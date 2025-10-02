import os
import re
import fitz  # PyMuPDF
import spacy
import nltk
from textblob import TextBlob
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.cluster import KMeans
import tempfile
import logging

# Download required NLTK data
try:
    nltk.data.find('tokenizers/punkt')
except LookupError:
    nltk.download('punkt')

try:
    nltk.data.find('corpora/stopwords')
except LookupError:
    nltk.download('stopwords')

# Load spaCy model
try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    print("Please install the English model: python -m spacy download en_core_web_sm")
    # Fallback to a simple tokenizer
    nlp = None

class SyllabusProcessor:
    def __init__(self):
        self.logger = logging.getLogger(__name__)
        
        # Common educational keywords for topic extraction
        self.topic_indicators = [
            'chapter', 'unit', 'lesson', 'section', 'topic', 'module',
            'part', 'assignment', 'project', 'exam', 'test', 'quiz',
            'homework', 'exercise', 'activity', 'lab', 'workshop'
        ]
        
        # Difficulty indicators
        self.difficulty_keywords = {
            'easy': ['basic', 'introduction', 'fundamental', 'overview', 'simple'],
            'medium': ['intermediate', 'analysis', 'application', 'practice'],
            'hard': ['advanced', 'complex', 'synthesis', 'evaluation', 'critical']
        }
        
        # Subject-specific patterns
        self.subject_patterns = {
            'mathematics': r'\b(?:theorem|proof|equation|formula|calculation|algebra|geometry|calculus|statistics)\b',
            'science': r'\b(?:experiment|hypothesis|theory|observation|analysis|reaction|formula|law)\b',
            'literature': r'\b(?:analysis|essay|poem|novel|character|theme|symbolism|metaphor)\b',
            'history': r'\b(?:event|period|civilization|revolution|war|treaty|empire|dynasty)\b',
            'computer science': r'\b(?:algorithm|programming|data structure|software|hardware|database|network)\b'
        }

    def extract_text_from_pdf(self, file_path):
        """Extract text from PDF file using PyMuPDF"""
        try:
            doc = fitz.open(file_path)
            text = ""
            
            for page_num in range(len(doc)):
                page = doc.load_page(page_num)
                text += page.get_text()
            
            doc.close()
            return text
        except Exception as e:
            self.logger.error(f"Error extracting text from PDF: {str(e)}")
            return ""

    def extract_text_from_file(self, file):
        """Extract text from uploaded file"""
        # Save uploaded file temporarily
        with tempfile.NamedTemporaryFile(delete=False, suffix=f".{file.filename.split('.')[-1]}") as temp_file:
            file.save(temp_file.name)
            temp_path = temp_file.name

        try:
            filename = file.filename.lower()
            
            if filename.endswith('.pdf'):
                text = self.extract_text_from_pdf(temp_path)
            elif filename.endswith(('.txt', '.md')):
                with open(temp_path, 'r', encoding='utf-8') as f:
                    text = f.read()
            else:
                # Try textract for other formats
                try:
                    import textract
                    text = textract.process(temp_path).decode('utf-8')
                except:
                    raise ValueError(f"Unsupported file format: {filename}")
            
            return text
        finally:
            # Clean up temporary file
            os.unlink(temp_path)

    def preprocess_text(self, text):
        """Clean and preprocess text"""
        # Remove extra whitespace and normalize
        text = re.sub(r'\s+', ' ', text)
        
        # Remove page numbers and headers/footers
        text = re.sub(r'\b(?:page|p\.)\s*\d+\b', '', text, flags=re.IGNORECASE)
        
        # Remove common document artifacts
        text = re.sub(r'©.*?\d{4}', '', text)  # Copyright notices
        text = re.sub(r'\b\d{1,2}/\d{1,2}/\d{2,4}\b', '', text)  # Dates
        
        return text.strip()

    def extract_topics_with_nlp(self, text, subject=""):
        """Extract topics using NLP techniques"""
        topics = []
        
        if not nlp:
            # Fallback to simple pattern matching
            return self.extract_topics_simple(text)
        
        # Process text with spaCy
        doc = nlp(text)
        
        # Extract topics based on patterns and named entities
        sentences = [sent.text.strip() for sent in doc.sents if len(sent.text.strip()) > 10]
        
        for sentence in sentences:
            # Check for topic indicators
            sentence_lower = sentence.lower()
            
            # Look for numbered lists (1., 2., Chapter 1, etc.)
            number_pattern = re.search(r'\b(?:chapter|unit|lesson|section)\s*\d+[:.]\s*(.+?)(?:\n|$)', sentence, re.IGNORECASE)
            if number_pattern:
                topic_text = number_pattern.group(1).strip()
                if len(topic_text) > 5 and len(topic_text) < 100:
                    topics.append({
                        'topic': topic_text,
                        'source_sentence': sentence,
                        'confidence': 0.9
                    })
                continue
            
            # Look for bullet points or dashes
            bullet_pattern = re.search(r'^[\s\-•▪▫]\s*(.+)$', sentence.strip())
            if bullet_pattern:
                topic_text = bullet_pattern.group(1).strip()
                if len(topic_text) > 5 and len(topic_text) < 100:
                    topics.append({
                        'topic': topic_text,
                        'source_sentence': sentence,
                        'confidence': 0.7
                    })
                continue
            
            # Check for topic indicators in the sentence
            for indicator in self.topic_indicators:
                if indicator in sentence_lower:
                    # Extract the topic after the indicator
                    pattern = rf'\b{indicator}\s*\d*[:\-\s]*(.+?)(?:[.!?]|\n|$)'
                    match = re.search(pattern, sentence, re.IGNORECASE)
                    if match:
                        topic_text = match.group(1).strip()
                        if len(topic_text) > 5 and len(topic_text) < 100:
                            topics.append({
                                'topic': topic_text,
                                'source_sentence': sentence,
                                'confidence': 0.8
                            })
        
        return topics

    def extract_topics_simple(self, text):
        """Simple pattern-based topic extraction as fallback"""
        topics = []
        lines = text.split('\n')
        
        for line in lines:
            line = line.strip()
            if not line or len(line) < 5:
                continue
            
            # Look for numbered items
            if re.match(r'^\d+[\.\)\s]', line):
                topic = re.sub(r'^\d+[\.\)\s]+', '', line).strip()
                if topic and len(topic) < 100:
                    topics.append({
                        'topic': topic,
                        'source_sentence': line,
                        'confidence': 0.6
                    })
            
            # Look for bulleted items
            elif re.match(r'^[\-\*\•]\s+', line):
                topic = re.sub(r'^[\-\*\•]\s+', '', line).strip()
                if topic and len(topic) < 100:
                    topics.append({
                        'topic': topic,
                        'source_sentence': line,
                        'confidence': 0.5
                    })
        
        return topics

    def estimate_difficulty(self, topic_text, subject=""):
        """Estimate topic difficulty based on keywords and complexity"""
        topic_lower = topic_text.lower()
        
        # Check for difficulty keywords
        for difficulty, keywords in self.difficulty_keywords.items():
            if any(keyword in topic_lower for keyword in keywords):
                return difficulty
        
        # Use text complexity as indicator
        blob = TextBlob(topic_text)
        word_count = len(blob.words)
        avg_word_length = sum(len(word) for word in blob.words) / max(word_count, 1)
        
        # Simple heuristic based on complexity
        if avg_word_length > 6 or word_count > 8:
            return 'hard'
        elif avg_word_length > 4 or word_count > 5:
            return 'medium'
        else:
            return 'easy'

    def estimate_hours(self, topic_text, difficulty):
        """Estimate study hours for a topic"""
        word_count = len(topic_text.split())
        
        # Base hours based on word count (proxy for complexity)
        base_hours = max(1, word_count * 0.1)
        
        # Adjust based on difficulty
        multipliers = {'easy': 1.0, 'medium': 1.5, 'hard': 2.0}
        estimated_hours = base_hours * multipliers.get(difficulty, 1.5)
        
        # Round to reasonable values
        return round(max(1, min(estimated_hours, 20)), 1)

    def extract_subtopics(self, topic_text):
        """Extract potential subtopics from topic text"""
        subtopics = []
        
        # Look for comma-separated items
        if ',' in topic_text:
            potential_subtopics = [item.strip() for item in topic_text.split(',')]
            if len(potential_subtopics) > 1:
                subtopics = potential_subtopics[1:]  # First item is main topic
        
        # Look for "and" separated items
        elif ' and ' in topic_text.lower():
            potential_subtopics = re.split(r'\s+and\s+', topic_text, flags=re.IGNORECASE)
            if len(potential_subtopics) > 1:
                subtopics = potential_subtopics[1:]
        
        return [sub.strip() for sub in subtopics if len(sub.strip()) > 3]

    def extract_topics(self, file, subject="", grade=""):
        """Main method to extract and structure topics from syllabus"""
        try:
            # Extract text from file
            text = self.extract_text_from_file(file)
            
            if not text or len(text.strip()) < 50:
                return {
                    'success': False,
                    'error': 'Could not extract sufficient text from the file'
                }
            
            # Preprocess text
            cleaned_text = self.preprocess_text(text)
            
            # Extract topics using NLP
            raw_topics = self.extract_topics_with_nlp(cleaned_text, subject)
            
            if not raw_topics:
                return {
                    'success': False,
                    'error': 'No topics could be extracted from the syllabus'
                }
            
            # Structure the topics
            structured_topics = []
            for raw_topic in raw_topics:
                topic_text = raw_topic['topic']
                
                # Estimate properties
                difficulty = self.estimate_difficulty(topic_text, subject)
                estimated_hours = self.estimate_hours(topic_text, difficulty)
                subtopics = self.extract_subtopics(topic_text)
                
                structured_topic = {
                    'topic': topic_text,
                    'subtopics': subtopics,
                    'estimatedHours': estimated_hours,
                    'difficulty': difficulty,
                    'priority': 3,  # Default priority
                    'confidence': raw_topic['confidence']
                }
                
                structured_topics.append(structured_topic)
            
            # Remove duplicates and sort by confidence
            seen_topics = set()
            unique_topics = []
            
            for topic in sorted(structured_topics, key=lambda x: x['confidence'], reverse=True):
                topic_key = topic['topic'].lower().strip()
                if topic_key not in seen_topics and len(topic_key) > 3:
                    seen_topics.add(topic_key)
                    unique_topics.append(topic)
            
            # Calculate total estimated hours
            total_hours = sum(topic['estimatedHours'] for topic in unique_topics)
            
            return {
                'success': True,
                'topics': unique_topics,
                'totalEstimatedHours': total_hours,
                'summary': {
                    'totalTopics': len(unique_topics),
                    'averageHoursPerTopic': round(total_hours / len(unique_topics), 1) if unique_topics else 0,
                    'difficultyDistribution': {
                        'easy': len([t for t in unique_topics if t['difficulty'] == 'easy']),
                        'medium': len([t for t in unique_topics if t['difficulty'] == 'medium']),
                        'hard': len([t for t in unique_topics if t['difficulty'] == 'hard'])
                    }
                }
            }
            
        except Exception as e:
            self.logger.error(f"Error processing syllabus: {str(e)}")
            return {
                'success': False,
                'error': f'Error processing syllabus: {str(e)}'
            }