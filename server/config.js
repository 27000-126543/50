export default {
  JWT_SECRET: process.env.JWT_SECRET || 'smart-elderly-care-secret-key-2024',
  JWT_EXPIRES_IN: '24h',
  PORT: process.env.PORT || 3002,
  DB_PATH: process.env.DB_PATH || './server/db/database.sqlite',
  
  ROLES: {
    ADMIN: 'admin',
    SUPERVISOR: 'supervisor',
    SOCIAL_WORKER: 'social_worker',
    CAREGIVER: 'caregiver',
    FAMILY: 'family'
  },

  CARE_LEVELS: {
    INDEPENDENT: 'independent',
    SEMI_CARE: 'semi_care',
    FULL_CARE: 'full_care',
    SPECIAL_CARE: 'special_care'
  },

  HEALTH_THRESHOLDS: {
    HEART_RATE: { min: 60, max: 100 },
    BLOOD_PRESSURE_SYSTOLIC: { min: 90, max: 140 },
    BLOOD_PRESSURE_DIASTOLIC: { min: 60, max: 90 },
    BLOOD_OXYGEN: { min: 95 },
    TEMPERATURE: { min: 36.0, max: 37.3 }
  },

  EMERGENCY_ESCALATION_SECONDS: 30,
  OVERDUE_SUSPEND_DAYS: 30
}
