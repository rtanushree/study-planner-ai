import random
import re
from datetime import datetime, timedelta
from typing import List, Dict, Any
import logging
from textblob import TextBlob

class AdaptiveQuizGenerator:
    def __init__(self):
        self.logger = logging.getLogger(__name__)
        
        # Question templates by difficulty
        self.question_templates = {
            'easy': [
                "What is {concept}?",
                "Define {concept}.",
                "List the main features of {concept}.",
                "What are the basic components of {concept}?",
                "Identify {concept}."
            ],
            'medium': [
                "Explain how {concept} works.",
                "Compare {concept} with {alternative}.",
                "What is the relationship between {concept} and {related}?",
                "How does {concept} affect {outcome}?",
                "Analyze the importance of {concept}."
            ],
            'hard': [
                "Evaluate the effectiveness of {concept} in {context}.",
                "Critically analyze {concept} and its implications.",
                "Synthesize the concepts of {concept} and {related} to solve {problem}.",
                "What would happen if {concept} were modified in {scenario}?",
                "Design a solution using {concept} for {challenge}."
            ]
        }
        
        # Question types
        self.question_types = [
            'multiple_choice',
            'true_false',
            'short_answer',
            'fill_blank'
        ]
        
        # Subject-specific question patterns
        self.subject_patterns = {
            'mathematics': {
                'keywords': ['formula', 'equation', 'theorem', 'proof', 'calculation'],
                'templates': [
                    "Calculate {expression}",
                    "Solve for {variable} in {equation}",
                    "Prove that {statement}",
                    "Find the {property} of {object}"
                ]
            },
            'science': {
                'keywords': ['experiment', 'hypothesis', 'theory', 'reaction', 'observation'],
                'templates': [
                    "What happens when {condition}?",
                    "Explain the {process} in {system}",
                    "What is the result of {experiment}?",
                    "How does {factor} affect {outcome}?"
                ]
            },
            'literature': {
                'keywords': ['character', 'theme', 'symbolism', 'plot', 'metaphor'],
                'templates': [
                    "Analyze the character of {character}",
                    "What does {symbol} represent?",
                    "Discuss the theme of {theme}",
                    "How does {technique} contribute to {effect}?"
                ]
            },
            'history': {
                'keywords': ['event', 'period', 'cause', 'effect', 'significance'],
                'templates': [
                    "What were the causes of {event}?",
                    "Explain the significance of {event}",
                    "How did {event} affect {outcome}?",
                    "Compare {period1} with {period2}"
                ]
            }
        }

    def extract_key_concepts(self, topic_text: str, subtopics: List[str] = None) -> List[str]:
        """Extract key concepts from topic text using NLP"""
        concepts = []
        
        # Use TextBlob for basic NLP
        blob = TextBlob(topic_text)
        
        # Extract noun phrases as potential concepts
        noun_phrases = [str(phrase).lower() for phrase in blob.noun_phrases if len(phrase) > 2]
        concepts.extend(noun_phrases)
        
        # Extract important words (nouns, adjectives)
        important_words = []
        for word, tag in blob.tags:
            if tag.startswith('NN') or tag.startswith('JJ'):  # Nouns and adjectives
                if len(word) > 3 and word.lower() not in ['this', 'that', 'with', 'from']:
                    important_words.append(word.lower())
        
        concepts.extend(important_words)
        
        # Add subtopics as concepts
        if subtopics:
            concepts.extend([sub.lower().strip() for sub in subtopics])
        
        # Remove duplicates and return top concepts
        unique_concepts = list(set(concepts))
        return unique_concepts[:10]  # Return top 10 concepts

    def generate_multiple_choice_question(self, concept: str, difficulty: str, topic: str) -> Dict:
        """Generate a multiple choice question"""
        # Choose template based on difficulty
        templates = self.question_templates[difficulty]
        template = random.choice(templates)
        
        question_text = template.format(
            concept=concept,
            alternative=f"alternative to {concept}",
            related=f"related concept",
            outcome=f"the outcome",
            context=f"practical applications",
            problem=f"real-world problems",
            scenario=f"different scenarios",
            challenge=f"complex challenges"
        )
        
        # Generate plausible options
        correct_answer = f"The correct explanation of {concept}"
        
        distractors = [
            f"An incorrect interpretation of {concept}",
            f"A partially correct but incomplete explanation",
            f"A common misconception about {concept}"
        ]
        
        options = [correct_answer] + distractors
        random.shuffle(options)
        
        correct_index = options.index(correct_answer)
        
        return {
            'type': 'multiple_choice',
            'question': question_text,
            'options': options,
            'correct_answer': correct_index,
            'explanation': f"The correct answer relates to the fundamental understanding of {concept} in the context of {topic}.",
            'difficulty': difficulty,
            'concept': concept
        }

    def generate_true_false_question(self, concept: str, difficulty: str, topic: str) -> Dict:
        """Generate a true/false question"""
        # Create statements that could be true or false
        is_true = random.choice([True, False])
        
        if difficulty == 'easy':
            if is_true:
                statement = f"{concept} is an important concept in {topic}"
            else:
                statement = f"{concept} is not related to {topic}"
        elif difficulty == 'medium':
            if is_true:
                statement = f"{concept} plays a significant role in understanding {topic}"
            else:
                statement = f"{concept} has no practical applications in {topic}"
        else:  # hard
            if is_true:
                statement = f"Understanding {concept} is crucial for mastering advanced aspects of {topic}"
            else:
                statement = f"{concept} contradicts the fundamental principles of {topic}"
        
        return {
            'type': 'true_false',
            'question': f"True or False: {statement}",
            'correct_answer': is_true,
            'explanation': f"This statement is {'true' if is_true else 'false'} because {concept} {'is' if is_true else 'is not'} directly related to the core concepts in {topic}.",
            'difficulty': difficulty,
            'concept': concept
        }

    def generate_short_answer_question(self, concept: str, difficulty: str, topic: str) -> Dict:
        """Generate a short answer question"""
        templates = self.question_templates[difficulty]
        template = random.choice(templates)
        
        question_text = template.format(
            concept=concept,
            alternative=f"similar concepts",
            related=f"related topics",
            outcome=f"practical outcomes",
            context=f"{topic}",
            problem=f"challenges in {topic}",
            scenario=f"real-world applications",
            challenge=f"complex problems"
        )
        
        # Generate sample answer keywords
        answer_keywords = [concept]
        if difficulty == 'medium':
            answer_keywords.extend(['explanation', 'example', 'application'])
        elif difficulty == 'hard':
            answer_keywords.extend(['analysis', 'evaluation', 'synthesis', 'critical thinking'])
        
        return {
            'type': 'short_answer',
            'question': question_text,
            'answer_keywords': answer_keywords,
            'explanation': f"A good answer should include discussion of {concept} and its relevance to {topic}.",
            'difficulty': difficulty,
            'concept': concept
        }

    def generate_fill_blank_question(self, concept: str, difficulty: str, topic: str) -> Dict:
        """Generate a fill-in-the-blank question"""
        if difficulty == 'easy':
            sentence = f"The concept of _______ is fundamental to understanding {topic}."
        elif difficulty == 'medium':
            sentence = f"In {topic}, _______ plays a crucial role in determining the overall effectiveness."
        else:  # hard
            sentence = f"The relationship between _______ and other concepts in {topic} demonstrates the complexity of the subject."
        
        return {
            'type': 'fill_blank',
            'question': sentence,
            'correct_answer': concept,
            'explanation': f"The blank should be filled with '{concept}' as it directly relates to the context of {topic}.",
            'difficulty': difficulty,
            'concept': concept
        }

    def generate_questions_for_topic(self, topic: str, subtopics: List[str], 
                                   difficulty: str, num_questions: int) -> List[Dict]:
        """Generate multiple questions for a topic"""
        questions = []
        concepts = self.extract_key_concepts(topic, subtopics)
        
        if not concepts:
            # Fallback: use topic itself as concept
            concepts = [topic.lower()]
        
        # Ensure we have enough concepts
        while len(concepts) < num_questions:
            concepts.extend(concepts)
        
        # Generate questions with variety
        question_generators = [
            self.generate_multiple_choice_question,
            self.generate_true_false_question,
            self.generate_short_answer_question,
            self.generate_fill_blank_question
        ]
        
        for i in range(num_questions):
            concept = concepts[i % len(concepts)]
            generator = question_generators[i % len(question_generators)]
            
            try:
                question = generator(concept, difficulty, topic)
                question['id'] = f"q_{i+1}_{int(datetime.now().timestamp())}"
                questions.append(question)
            except Exception as e:
                self.logger.error(f"Error generating question {i+1}: {str(e)}")
                # Fallback simple question
                questions.append({
                    'id': f"q_{i+1}_{int(datetime.now().timestamp())}",
                    'type': 'short_answer',
                    'question': f"Explain {concept} in the context of {topic}.",
                    'answer_keywords': [concept, topic],
                    'explanation': f"This question tests understanding of {concept}.",
                    'difficulty': difficulty,
                    'concept': concept
                })
        
        return questions

    def calculate_user_performance(self, quiz_history: List[Dict]) -> Dict:
        """Calculate user performance metrics"""
        if not quiz_history:
            return {
                'average_score': 70,
                'total_quizzes': 0,
                'improvement_trend': 0,
                'weak_topics': [],
                'strong_topics': []
            }
        
        # Calculate basic metrics
        scores = [quiz.get('score', 0) for quiz in quiz_history]
        average_score = sum(scores) / len(scores)
        
        # Calculate improvement trend (recent vs older scores)
        if len(scores) >= 4:
            recent_scores = scores[-3:]
            older_scores = scores[:-3]
            improvement_trend = sum(recent_scores) / len(recent_scores) - sum(older_scores) / len(older_scores)
        else:
            improvement_trend = 0
        
        # Identify weak and strong topics
        topic_performance = {}
        for quiz in quiz_history:
            topic_id = quiz.get('topicId', 'unknown')
            score = quiz.get('score', 0)
            
            if topic_id not in topic_performance:
                topic_performance[topic_id] = []
            topic_performance[topic_id].append(score)
        
        # Calculate average scores per topic
        topic_averages = {
            topic: sum(scores) / len(scores) 
            for topic, scores in topic_performance.items()
        }
        
        # Sort topics by performance
        sorted_topics = sorted(topic_averages.items(), key=lambda x: x[1])
        weak_topics = [topic for topic, score in sorted_topics[:3] if score < 70]
        strong_topics = [topic for topic, score in sorted_topics[-3:] if score > 85]
        
        return {
            'average_score': round(average_score, 1),
            'total_quizzes': len(quiz_history),
            'improvement_trend': round(improvement_trend, 1),
            'weak_topics': weak_topics,
            'strong_topics': strong_topics,
            'topic_performance': topic_averages
        }

    def adapt_difficulty(self, user_id: str, quiz_results: List[Dict]) -> str:
        """Adapt difficulty based on recent quiz performance"""
        if not quiz_results:
            return 'medium'  # Default difficulty
        
        # Get recent performance (last 5 quizzes)
        recent_results = quiz_results[-5:]
        recent_scores = [result.get('score', 0) for result in recent_results]
        average_recent_score = sum(recent_scores) / len(recent_scores)
        
        # Adapt difficulty based on performance
        if average_recent_score >= 85:
            return 'hard'
        elif average_recent_score >= 65:
            return 'medium'
        else:
            return 'easy'

    def generate_quiz(self, topic: str, difficulty: str, num_questions: int = 10, 
                     quiz_history: List[Dict] = None) -> Dict:
        """Generate a complete quiz for a topic"""
        try:
            # Parse topic information
            topic_data = topic if isinstance(topic, dict) else {'topic': topic, 'subtopics': []}
            topic_text = topic_data.get('topic', str(topic))
            subtopics = topic_data.get('subtopics', [])
            
            # Adjust difficulty based on history if adaptive is enabled
            if quiz_history:
                performance = self.calculate_user_performance(quiz_history)
                if performance['average_score'] > 90 and difficulty == 'medium':
                    difficulty = 'hard'
                elif performance['average_score'] < 50 and difficulty == 'medium':
                    difficulty = 'easy'
            
            # Generate questions
            questions = self.generate_questions_for_topic(
                topic_text, subtopics, difficulty, num_questions
            )
            
            if not questions:
                return {
                    'success': False,
                    'error': 'Failed to generate quiz questions'
                }
            
            # Calculate estimated completion time
            time_per_question = {'easy': 1, 'medium': 1.5, 'hard': 2}  # minutes
            estimated_time = int(num_questions * time_per_question[difficulty])
            
            return {
                'success': True,
                'quiz': {
                    'id': f"quiz_{int(datetime.now().timestamp())}",
                    'topic': topic_text,
                    'difficulty': difficulty,
                    'questions': questions,
                    'estimatedTime': estimated_time,
                    'totalQuestions': len(questions),
                    'createdAt': datetime.now().isoformat()
                }
            }
            
        except Exception as e:
            self.logger.error(f"Error generating quiz: {str(e)}")
            return {
                'success': False,
                'error': f'Error generating quiz: {str(e)}'
            }

    def score_quiz(self, quiz: Dict, user_answers: Dict) -> Dict:
        """Score a completed quiz"""
        try:
            questions = quiz.get('questions', [])
            correct_answers = 0
            question_results = []
            
            for question in questions:
                question_id = question.get('id')
                user_answer = user_answers.get(question_id)
                
                is_correct = False
                explanation = question.get('explanation', '')
                
                if question['type'] == 'multiple_choice':
                    is_correct = user_answer == question['correct_answer']
                elif question['type'] == 'true_false':
                    is_correct = user_answer == question['correct_answer']
                elif question['type'] == 'fill_blank':
                    if user_answer and isinstance(user_answer, str):
                        is_correct = user_answer.lower().strip() == question['correct_answer'].lower().strip()
                elif question['type'] == 'short_answer':
                    if user_answer and isinstance(user_answer, str):
                        # Check if answer contains key concepts
                        answer_lower = user_answer.lower()
                        keywords = question.get('answer_keywords', [])
                        keyword_matches = sum(1 for keyword in keywords if keyword.lower() in answer_lower)
                        is_correct = keyword_matches >= len(keywords) * 0.5  # At least 50% of keywords
                
                if is_correct:
                    correct_answers += 1
                
                question_results.append({
                    'question_id': question_id,
                    'question': question['question'],
                    'user_answer': user_answer,
                    'correct_answer': question.get('correct_answer'),
                    'is_correct': is_correct,
                    'explanation': explanation
                })
            
            # Calculate score
            total_questions = len(questions)
            score_percentage = (correct_answers / total_questions) * 100 if total_questions > 0 else 0
            
            # Determine performance level
            if score_percentage >= 90:
                performance_level = 'excellent'
            elif score_percentage >= 80:
                performance_level = 'good'
            elif score_percentage >= 70:
                performance_level = 'satisfactory'
            elif score_percentage >= 60:
                performance_level = 'needs_improvement'
            else:
                performance_level = 'poor'
            
            return {
                'success': True,
                'results': {
                    'score': round(score_percentage, 1),
                    'correct_answers': correct_answers,
                    'total_questions': total_questions,
                    'performance_level': performance_level,
                    'question_results': question_results,
                    'completed_at': datetime.now().isoformat()
                }
            }
            
        except Exception as e:
            self.logger.error(f"Error scoring quiz: {str(e)}")
            return {
                'success': False,
                'error': f'Error scoring quiz: {str(e)}'
            }