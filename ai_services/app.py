from flask import Flask, request, jsonify
from flask_cors import CORS
import os
from dotenv import load_dotenv

from nlp.syllabus_processor import SyllabusProcessor
from study_planner.ai_planner import AIStudyPlanner
from quiz_generator.adaptive_quiz import AdaptiveQuizGenerator

load_dotenv()

app = Flask(__name__)
CORS(app)

# Initialize AI services
syllabus_processor = SyllabusProcessor()
study_planner = AIStudyPlanner()
quiz_generator = AdaptiveQuizGenerator()

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'OK',
        'services': {
            'syllabus_processor': True,
            'study_planner': True,
            'quiz_generator': True
        }
    })

@app.route('/process-syllabus', methods=['POST'])
def process_syllabus():
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        # Get additional context from form data
        subject = request.form.get('subject', '')
        grade = request.form.get('grade', '')
        
        # Process the syllabus file
        result = syllabus_processor.extract_topics(file, subject, grade)
        
        return jsonify(result)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/generate-study-plan', methods=['POST'])
def generate_study_plan():
    try:
        data = request.json
        
        # Required fields validation
        required_fields = ['topics', 'start_date', 'end_date', 'daily_hours', 'preferred_times']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing field: {field}'}), 400
        
        # Generate study plan
        study_plan = study_planner.generate_plan(
            topics=data['topics'],
            start_date=data['start_date'],
            end_date=data['end_date'],
            daily_hours=data['daily_hours'],
            preferred_times=data['preferred_times'],
            user_progress=data.get('user_progress', {})
        )
        
        return jsonify(study_plan)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/generate-quiz', methods=['POST'])
def generate_quiz():
    try:
        data = request.json
        
        # Required fields validation
        required_fields = ['topic', 'difficulty']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing field: {field}'}), 400
        
        # Generate quiz
        quiz = quiz_generator.generate_quiz(
            topic=data['topic'],
            difficulty=data['difficulty'],
            num_questions=data.get('num_questions', 10),
            quiz_history=data.get('quiz_history', [])
        )
        
        return jsonify(quiz)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/adapt-difficulty', methods=['POST'])
def adapt_difficulty():
    try:
        data = request.json
        
        # Required fields validation
        required_fields = ['user_id', 'quiz_results']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing field: {field}'}), 400
        
        # Adapt difficulty based on performance
        new_difficulty = quiz_generator.adapt_difficulty(
            user_id=data['user_id'],
            quiz_results=data['quiz_results']
        )
        
        return jsonify({'recommended_difficulty': new_difficulty})
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/update-study-plan', methods=['POST'])
def update_study_plan():
    try:
        data = request.json
        
        # Required fields validation
        required_fields = ['current_plan', 'completed_topics', 'remaining_days']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing field: {field}'}), 400
        
        # Update study plan based on progress
        updated_plan = study_planner.update_plan(
            current_plan=data['current_plan'],
            completed_topics=data['completed_topics'],
            remaining_days=data['remaining_days'],
            daily_hours=data.get('daily_hours'),
            performance_data=data.get('performance_data', {})
        )
        
        return jsonify(updated_plan)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Endpoint not found'}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': 'Internal server error'}), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5001))
    debug = os.environ.get('FLASK_DEBUG', 'False').lower() == 'true'
    app.run(host='0.0.0.0', port=port, debug=debug)