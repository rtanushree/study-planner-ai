from datetime import datetime, timedelta
import math
import random
from typing import List, Dict, Any
import logging

class AIStudyPlanner:
    def __init__(self):
        self.logger = logging.getLogger(__name__)
        
        # Learning efficiency factors
        self.difficulty_multipliers = {
            'easy': 1.0,
            'medium': 1.3,
            'hard': 1.7
        }
        
        # Time slot preferences (hour ranges)
        self.time_slots = {
            'morning': (6, 12),
            'afternoon': (12, 18),
            'evening': (18, 22)
        }
        
        # Optimal study session lengths (in hours)
        self.optimal_session_lengths = {
            'easy': 1.5,
            'medium': 2.0,
            'hard': 1.0  # Shorter sessions for difficult topics
        }

    def calculate_available_study_days(self, start_date: str, end_date: str) -> int:
        """Calculate available study days between dates"""
        start = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
        end = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
        return max(1, (end - start).days)

    def prioritize_topics(self, topics: List[Dict], user_progress: Dict = None) -> List[Dict]:
        """Prioritize topics based on difficulty, dependencies, and user progress"""
        if not user_progress:
            user_progress = {}
        
        # Calculate priority scores
        for topic in topics:
            topic_id = topic.get('_id', topic.get('topic', ''))
            
            # Base priority score
            priority_score = topic.get('priority', 3)
            
            # Adjust based on difficulty (harder topics get higher priority early on)
            difficulty_bonus = {'easy': 0, 'medium': 1, 'hard': 2}
            priority_score += difficulty_bonus.get(topic.get('difficulty', 'medium'), 1)
            
            # Adjust based on estimated hours (longer topics get higher priority)
            hours_bonus = min(2, topic.get('estimatedHours', 2) / 5)
            priority_score += hours_bonus
            
            # Reduce priority if already started or completed
            if topic_id in user_progress:
                progress_status = user_progress[topic_id].get('status', 'pending')
                if progress_status == 'completed':
                    priority_score = 0  # Completed topics go to the end
                elif progress_status == 'in-progress':
                    priority_score += 3  # Continue in-progress topics first
            
            topic['calculated_priority'] = priority_score
        
        # Sort by calculated priority (higher first)
        return sorted(topics, key=lambda x: x.get('calculated_priority', 0), reverse=True)

    def distribute_topics_across_days(self, topics: List[Dict], available_days: int, daily_hours: float) -> List[Dict]:
        """Distribute topics across available study days"""
        total_estimated_hours = sum(topic.get('estimatedHours', 2) for topic in topics)
        total_available_hours = available_days * daily_hours
        
        # If we have more time than needed, add buffer
        if total_available_hours > total_estimated_hours:
            time_buffer = 1.2  # 20% buffer
        else:
            time_buffer = total_available_hours / total_estimated_hours
        
        daily_plans = []
        current_day = 0
        current_day_hours = 0
        current_day_topics = []
        
        for topic in topics:
            # Adjust estimated hours based on difficulty and available time
            adjusted_hours = topic.get('estimatedHours', 2) * time_buffer
            topic['adjustedHours'] = round(adjusted_hours, 1)
            
            # Check if topic fits in current day
            if current_day_hours + adjusted_hours <= daily_hours and current_day < available_days:
                # Add to current day
                current_day_topics.append({
                    'topicId': topic.get('_id', str(len(daily_plans) * 10 + len(current_day_topics))),
                    'topic': topic.get('topic', ''),
                    'allocatedHours': adjusted_hours,
                    'difficulty': topic.get('difficulty', 'medium'),
                    'subtopics': topic.get('subtopics', []),
                    'status': 'pending',
                    'actualHoursSpent': 0
                })
                current_day_hours += adjusted_hours
            else:
                # Save current day and start new day
                if current_day_topics:
                    daily_plans.append({
                        'day': current_day + 1,
                        'topics': current_day_topics,
                        'totalPlannedHours': round(current_day_hours, 1),
                        'totalActualHours': 0
                    })
                
                # Start new day
                current_day += 1
                if current_day >= available_days:
                    # If we're out of days, compress remaining topics
                    remaining_topics = topics[topics.index(topic):]
                    if daily_plans:
                        # Add remaining topics to the last day
                        last_day = daily_plans[-1]
                        for remaining_topic in remaining_topics:
                            compressed_hours = min(remaining_topic.get('estimatedHours', 2) * 0.7, 1.5)
                            last_day['topics'].append({
                                'topicId': remaining_topic.get('_id', str(len(daily_plans) * 10 + len(last_day['topics']))),
                                'topic': remaining_topic.get('topic', ''),
                                'allocatedHours': compressed_hours,
                                'difficulty': remaining_topic.get('difficulty', 'medium'),
                                'subtopics': remaining_topic.get('subtopics', []),
                                'status': 'pending',
                                'actualHoursSpent': 0
                            })
                            last_day['totalPlannedHours'] += compressed_hours
                    break
                
                current_day_topics = [{
                    'topicId': topic.get('_id', str((current_day + 1) * 10)),
                    'topic': topic.get('topic', ''),
                    'allocatedHours': adjusted_hours,
                    'difficulty': topic.get('difficulty', 'medium'),
                    'subtopics': topic.get('subtopics', []),
                    'status': 'pending',
                    'actualHoursSpent': 0
                }]
                current_day_hours = adjusted_hours
        
        # Add the last day if it has topics
        if current_day_topics and current_day < available_days:
            daily_plans.append({
                'day': current_day + 1,
                'topics': current_day_topics,
                'totalPlannedHours': round(current_day_hours, 1),
                'totalActualHours': 0
            })
        
        return daily_plans

    def add_dates_to_plans(self, daily_plans: List[Dict], start_date: str, preferred_times: Dict) -> List[Dict]:
        """Add actual dates and time recommendations to daily plans"""
        start = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
        
        for i, plan in enumerate(daily_plans):
            plan_date = start + timedelta(days=i)
            plan['date'] = plan_date.isoformat()
            
            # Recommend study times based on preferences and topic difficulty
            recommended_times = []
            
            # Get topics sorted by difficulty (hardest first when possible)
            topics_by_difficulty = sorted(plan['topics'], 
                                        key=lambda x: {'hard': 3, 'medium': 2, 'easy': 1}[x.get('difficulty', 'medium')], 
                                        reverse=True)
            
            # Assign time slots based on preferences
            available_slots = []
            if preferred_times.get('morning', False):
                available_slots.append('morning')
            if preferred_times.get('afternoon', False):
                available_slots.append('afternoon')
            if preferred_times.get('evening', False):
                available_slots.append('evening')
            
            if not available_slots:
                available_slots = ['afternoon']  # Default fallback
            
            # Distribute topics across preferred time slots
            for j, topic in enumerate(topics_by_difficulty):
                slot = available_slots[j % len(available_slots)]
                topic['recommendedTimeSlot'] = slot
                
                # Add specific time recommendation
                slot_range = self.time_slots[slot]
                start_hour = slot_range[0] + (j // len(available_slots)) * 2
                start_hour = min(start_hour, slot_range[1] - 2)  # Ensure we don't exceed slot range
                
                topic['recommendedStartTime'] = f"{start_hour:02d}:00"
                topic['recommendedEndTime'] = f"{start_hour + int(topic['allocatedHours']):02d}:{int((topic['allocatedHours'] % 1) * 60):02d}"
        
        return daily_plans

    def generate_study_tips(self, topics: List[Dict]) -> List[str]:
        """Generate study tips based on topic difficulty and content"""
        tips = []
        
        # Analyze topic distribution
        difficulties = [topic.get('difficulty', 'medium') for topic in topics]
        hard_count = difficulties.count('hard')
        medium_count = difficulties.count('medium')
        easy_count = difficulties.count('easy')
        
        # General tips
        tips.append("Take regular 10-15 minute breaks between study sessions to maintain focus.")
        
        if hard_count > medium_count + easy_count:
            tips.append("You have many challenging topics. Consider using active learning techniques like teaching concepts aloud or creating mind maps.")
            tips.append("Break down complex topics into smaller, manageable chunks.")
        
        if any('math' in topic.get('topic', '').lower() or 'calculation' in topic.get('topic', '').lower() for topic in topics):
            tips.append("For mathematical topics, practice solving problems regularly and work through examples step by step.")
        
        if any('essay' in topic.get('topic', '').lower() or 'writing' in topic.get('topic', '').lower() for topic in topics):
            tips.append("For writing topics, practice outlining your thoughts before writing and read examples of good writing.")
        
        tips.append("Review previously studied topics periodically to strengthen long-term retention.")
        tips.append("Use the Pomodoro Technique: 25 minutes of focused study followed by a 5-minute break.")
        
        return tips

    def generate_plan(self, topics: List[Dict], start_date: str, end_date: str, 
                     daily_hours: float, preferred_times: Dict, user_progress: Dict = None) -> Dict:
        """Generate a comprehensive study plan"""
        try:
            if not topics:
                return {
                    'success': False,
                    'error': 'No topics provided for study plan generation'
                }
            
            # Calculate available study days
            available_days = self.calculate_available_study_days(start_date, end_date)
            
            if available_days <= 0:
                return {
                    'success': False,
                    'error': 'Invalid date range for study plan'
                }
            
            # Prioritize topics
            prioritized_topics = self.prioritize_topics(topics, user_progress)
            
            # Distribute topics across days
            daily_plans = self.distribute_topics_across_days(prioritized_topics, available_days, daily_hours)
            
            # Add dates and time recommendations
            daily_plans_with_dates = self.add_dates_to_plans(daily_plans, start_date, preferred_times)
            
            # Generate study tips
            study_tips = self.generate_study_tips(prioritized_topics)
            
            # Calculate summary statistics
            total_planned_hours = sum(plan.get('totalPlannedHours', 0) for plan in daily_plans_with_dates)
            total_topics = len(prioritized_topics)
            
            return {
                'success': True,
                'studyPlan': {
                    'dailyPlans': daily_plans_with_dates,
                    'summary': {
                        'totalDays': len(daily_plans_with_dates),
                        'totalTopics': total_topics,
                        'totalPlannedHours': round(total_planned_hours, 1),
                        'averageHoursPerDay': round(total_planned_hours / len(daily_plans_with_dates), 1) if daily_plans_with_dates else 0,
                        'difficultyDistribution': {
                            'easy': len([t for t in prioritized_topics if t.get('difficulty') == 'easy']),
                            'medium': len([t for t in prioritized_topics if t.get('difficulty') == 'medium']),
                            'hard': len([t for t in prioritized_topics if t.get('difficulty') == 'hard'])
                        }
                    },
                    'studyTips': study_tips,
                    'generatedAt': datetime.now().isoformat()
                }
            }
            
        except Exception as e:
            self.logger.error(f"Error generating study plan: {str(e)}")
            return {
                'success': False,
                'error': f'Error generating study plan: {str(e)}'
            }

    def update_plan(self, current_plan: Dict, completed_topics: List[str], 
                   remaining_days: int, daily_hours: float = None, 
                   performance_data: Dict = None) -> Dict:
        """Update study plan based on progress and performance"""
        try:
            if not current_plan or not current_plan.get('dailyPlans'):
                return {
                    'success': False,
                    'error': 'Invalid current plan provided'
                }
            
            updated_plans = []
            pending_topics = []
            
            # Collect all pending topics from remaining days
            for plan in current_plan['dailyPlans']:
                plan_date = datetime.fromisoformat(plan['date'].replace('Z', '+00:00'))
                
                # If this day is in the future, check for pending topics
                if plan_date >= datetime.now():
                    for topic in plan['topics']:
                        if topic['status'] == 'pending' and topic.get('topicId') not in completed_topics:
                            pending_topics.append({
                                'topicId': topic.get('topicId'),
                                'topic': topic.get('topic'),
                                'allocatedHours': topic.get('allocatedHours'),
                                'difficulty': topic.get('difficulty'),
                                'subtopics': topic.get('subtopics', [])
                            })
            
            # Adjust hours based on performance data
            if performance_data:
                for topic in pending_topics:
                    topic_id = topic.get('topicId')
                    if topic_id in performance_data:
                        performance = performance_data[topic_id]
                        # Adjust hours based on performance (poor performance = more time needed)
                        if performance.get('averageScore', 70) < 60:
                            topic['allocatedHours'] *= 1.3
                        elif performance.get('averageScore', 70) > 85:
                            topic['allocatedHours'] *= 0.8
            
            # Redistribute pending topics across remaining days
            if pending_topics and remaining_days > 0:
                # Use current daily hours or provided daily hours
                hours_per_day = daily_hours or current_plan.get('summary', {}).get('averageHoursPerDay', 2)
                
                # Redistribute topics
                redistributed_plans = self.distribute_topics_across_days(
                    pending_topics, remaining_days, hours_per_day
                )
                
                # Add dates starting from tomorrow
                tomorrow = datetime.now() + timedelta(days=1)
                for i, plan in enumerate(redistributed_plans):
                    plan_date = tomorrow + timedelta(days=i)
                    plan['date'] = plan_date.isoformat()
                    plan['day'] = i + 1
                
                updated_plans = redistributed_plans
            
            # Generate new study tips based on updated plan
            study_tips = self.generate_study_tips(pending_topics)
            
            # Calculate new summary
            total_planned_hours = sum(plan.get('totalPlannedHours', 0) for plan in updated_plans)
            
            return {
                'success': True,
                'updatedPlan': {
                    'dailyPlans': updated_plans,
                    'summary': {
                        'totalDays': len(updated_plans),
                        'totalTopics': len(pending_topics),
                        'totalPlannedHours': round(total_planned_hours, 1),
                        'averageHoursPerDay': round(total_planned_hours / len(updated_plans), 1) if updated_plans else 0
                    },
                    'studyTips': study_tips,
                    'updatedAt': datetime.now().isoformat()
                }
            }
            
        except Exception as e:
            self.logger.error(f"Error updating study plan: {str(e)}")
            return {
                'success': False,
                'error': f'Error updating study plan: {str(e)}'
            }