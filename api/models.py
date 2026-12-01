"""
Django Models – AI Student Productivity

This file defines every database table ("model") the app stores.
Each class below becomes one table, and each models.CharField /
models.IntegerField / etc. field becomes a column in that table.
All data is stored in SQLite (zero config – just run
`python manage.py migrate` to create the tables).
"""
import uuid
from django.db import models
from django.utils import timezone


def gen_uuid():
    """Return a random 36-character UUID string, used as the primary key (id) of most models."""
    return str(uuid.uuid4())


# ── Task ──────────────────────────────────────────────────────
class Task(models.Model):
    """
    A piece of schoolwork the student must finish before its deadline.

    Key fields:
      deadline        – when the task is due (drives the AI urgency score)
      estimated_hours – how long the student thinks it will take
      weight          – 1-10 importance rating (drives the AI importance score)
      completed / completed_at – set when the student marks the task done
      tags            – free-form labels stored as a JSON list
    """
    TASK_TYPES = [
        ('assignment', 'Assignment'),
        ('exam',       'Exam'),
        ('project',    'Project'),
        ('reading',    'Reading'),
        ('other',      'Other'),
    ]
    id             = models.CharField(max_length=36, primary_key=True, default=gen_uuid, editable=False)
    title          = models.CharField(max_length=255)
    description    = models.TextField(blank=True, default='')
    deadline       = models.DateTimeField()
    course         = models.CharField(max_length=100, default='General')
    type           = models.CharField(max_length=20, choices=TASK_TYPES, default='assignment')
    estimated_hours = models.FloatField(default=2.0)
    weight         = models.IntegerField(default=5)        # 1-10 importance
    tags           = models.JSONField(default=list)
    completed      = models.BooleanField(default=False)
    completed_at   = models.DateTimeField(null=True, blank=True)
    created_at     = models.DateTimeField(auto_now_add=True)
    updated_at     = models.DateTimeField(auto_now=True)

    class Meta:
        """Newest tasks appear first in queries and the admin panel."""
        ordering = ['-created_at']

    def __str__(self):
        """Show the task title in the admin panel and logs."""
        return self.title


# ── Schedule Slot ─────────────────────────────────────────────
class ScheduleSlot(models.Model):
    """
    One repeating block on the student's weekly timetable
    (a study block, a class, a break, or exercise).

    Key fields:
      day / start_time / end_time – when the block happens each week
      recurring                   – True = it repeats every week
      color                       – hex color used by the frontend calendar
    """
    SLOT_TYPES = [
        ('study',    'Study'),
        ('class',    'Class'),
        ('break',    'Break'),
        ('exercise', 'Exercise'),
    ]
    DAYS = [
        ('monday',    'Monday'),
        ('tuesday',   'Tuesday'),
        ('wednesday', 'Wednesday'),
        ('thursday',  'Thursday'),
        ('friday',    'Friday'),
        ('saturday',  'Saturday'),
        ('sunday',    'Sunday'),
    ]
    id         = models.CharField(max_length=36, primary_key=True, default=gen_uuid, editable=False)
    title      = models.CharField(max_length=100)
    day        = models.CharField(max_length=10, choices=DAYS)
    start_time = models.TimeField()
    end_time   = models.TimeField()
    subject    = models.CharField(max_length=100, default='General')
    type       = models.CharField(max_length=20, choices=SLOT_TYPES, default='study')
    color      = models.CharField(max_length=20, default='#3b82d4')
    recurring  = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        """Order the weekly timetable day by day, then by start time."""
        ordering = ['day', 'start_time']

    def __str__(self):
        """e.g. "Morning study (monday 09:00:00)"."""
        return f"{self.title} ({self.day} {self.start_time})"


# ── Study Session ─────────────────────────────────────────────
class StudySession(models.Model):
    """
    One log entry for a single study session the student completed.

    Key fields:
      duration            – minutes actually studied
      distraction_minutes – minutes lost to distractions during the session
      task                – optional link to the Task this session worked on
      mood / productivity – how the student felt (used for trend analytics)
    """
    MOOD_CHOICES = [
        ('happy',    'Happy'),
        ('neutral',  'Neutral'),
        ('tired',    'Tired'),
        ('stressed', 'Stressed'),
    ]
    id                  = models.CharField(max_length=36, primary_key=True, default=gen_uuid, editable=False)
    subject             = models.CharField(max_length=100)
    task                = models.ForeignKey(Task, null=True, blank=True, on_delete=models.SET_NULL, related_name='sessions')
    duration            = models.IntegerField()            # minutes
    distraction_minutes = models.IntegerField(default=0)
    notes               = models.TextField(blank=True, default='')
    mood                = models.CharField(max_length=10, choices=MOOD_CHOICES, default='neutral')
    productivity        = models.IntegerField(default=5)   # 1-10
    date                = models.DateTimeField(default=timezone.now)

    class Meta:
        """Most recent sessions first."""
        ordering = ['-date']

    def __str__(self):
        """e.g. "Math – 45min on 2026-01-01"."""
        return f"{self.subject} – {self.duration}min on {self.date.date()}"


# ── Course ────────────────────────────────────────────────────
class Course(models.Model):
    """
    A subject the student is enrolled in this semester (e.g. "Mathematics").

    Task.course is stored as plain text matching Course.name – that is how
    tasks are grouped per course in the semester progress report.
    """
    id         = models.CharField(max_length=36, primary_key=True, default=gen_uuid, editable=False)
    name       = models.CharField(max_length=100)
    code       = models.CharField(max_length=30, blank=True, default='')
    instructor = models.CharField(max_length=100, blank=True, default='')
    credits    = models.IntegerField(default=3)
    color      = models.CharField(max_length=20, default='#3b82d4')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        """Show the course name in the admin panel."""
        return self.name


# ── Semester Event ────────────────────────────────────────────
class SemesterEvent(models.Model):
    """
    A fixed date on the semester calendar (exam, holiday, submission, etc.)
    shown on the student's timeline.
    """
    EVENT_TYPES = [
        ('exam',       'Exam'),
        ('holiday',    'Holiday'),
        ('submission', 'Submission'),
        ('other',      'Other'),
    ]
    id          = models.CharField(max_length=36, primary_key=True, default=gen_uuid, editable=False)
    title       = models.CharField(max_length=200)
    date        = models.DateField()
    type        = models.CharField(max_length=20, choices=EVENT_TYPES, default='other')
    course      = models.CharField(max_length=100, blank=True, default='')
    description = models.TextField(blank=True, default='')
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        """Show events in chronological order."""
        ordering = ['date']

    def __str__(self):
        """e.g. "Final exam (2026-01-20)"."""
        return f"{self.title} ({self.date})"


# ── Goal ──────────────────────────────────────────────────────
class Goal(models.Model):
    """
    A measurable target the student sets (e.g. "reach 100 points").
    current_value is updated by the student; achieved flips to True
    automatically once current_value >= target_value.
    """
    id            = models.CharField(max_length=36, primary_key=True, default=gen_uuid, editable=False)
    title         = models.CharField(max_length=200)
    target_date   = models.DateField(null=True, blank=True)
    metric        = models.CharField(max_length=50, default='completion')
    target_value  = models.IntegerField(default=100)
    current_value = models.IntegerField(default=0)
    achieved      = models.BooleanField(default=False)
    created_at    = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        """Show the goal title in the admin panel."""
        return self.title


# ── User Profile ──────────────────────────────────────────────
class UserProfile(models.Model):
    """
    App-wide settings for the (single) student using this app.

    Key fields:
      study_goal_hours     – daily study target the AI suggestions aim for
      pomodoro_work/break  – lengths of a Pomodoro work and break period
      preferred_study_time – when the student likes to study (used in tips)
    """
    id                   = models.AutoField(primary_key=True)
    name                 = models.CharField(max_length=100, default='Student')
    study_goal_hours     = models.IntegerField(default=6)
    pomodoro_work        = models.IntegerField(default=25)
    pomodoro_break       = models.IntegerField(default=5)
    preferred_study_time = models.CharField(max_length=20, default='morning')
    subjects             = models.JSONField(default=list)

    def __str__(self):
        return self.name

    @classmethod
    def get_profile(cls):
        """Always return the single profile (create if missing)."""
        # The app supports one profile; id=1 is fixed so get_or_create returns
        # the same row every time (creating it on the first call).
        profile, _ = cls.objects.get_or_create(id=1)
        return profile


# ── Daily Analytics Log ───────────────────────────────────────
class DailyLog(models.Model):
    """
    One row per calendar day summarizing study activity.
    Updated automatically every time a study session is saved,
    and used for the weekly charts and the study-streak counter.
    """
    date                = models.DateField(unique=True)
    study_minutes       = models.IntegerField(default=0)
    distraction_minutes = models.IntegerField(default=0)
    sessions            = models.IntegerField(default=0)

    class Meta:
        """Most recent days first."""
        ordering = ['-date']

    def __str__(self):
        """e.g. "Log 2026-01-01 – 120min"."""
        return f"Log {self.date} – {self.study_minutes}min"
