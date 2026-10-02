export default () => ({
  // app
  app_name: process.env.APP_NAME || 'ViVuBike',
  app_url: process.env.APP_URL,
  app_url_ssl: process.env.APP_URL_SSL,
  port: Number(process.env.PORT) || 4000,
  app_env: process.env.APP_ENV,
  app_logger: process.env.APP_LOGGER,
  // database
  database: {
    host: process.env.POSTGRES_HOST,
    port: Number(process.env.POSTGRES_PORT),
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    db: process.env.POSTGRES_DB,
    // Schema auto-sync from entities — ONLY for the very first local
    // bootstrap. All other environments must use migrations instead.
    synchronize: process.env.DB_SYNCHRONIZE === 'true',
  },
  // jwt
  jwt: {
    key: process.env.JWT_KEY,
    key_expired: process.env.JWT_KEY_EXPIRED,
    key_refresh: process.env.JWT_KEY_REFRESH,
    key_refresh_expired: process.env.JWT_KEY_REFRESH_EXPIRED,
  },
  rabbitmq: {
    user: process.env.RABBITMQ_DEFAULT_USER,
    password: process.env.RABBITMQ_DEFAULT_PASS,
    host: process.env.RABBITMQ_HOST,
    port: process.env.RABBITMQ_PORT,
    queue: process.env.RABBITMQ_QUEUE_NAME,
  },
  http: {
    timeout: process.env.HTTP_TIMEOUT,
    max_redirect: process.env.HTTP_MAX_REDIRECT,
  },
  file: {
    upload_folder: process.env.UPLOAD_FOLDER,
    // 'local' keeps writing to UPLOAD_FOLDER (legacy), 'supabase'
    // uploads to Supabase Storage (SUPABASE_URL + SERVICE_ROLE_KEY).
    upload_driver: process.env.UPLOAD_DRIVER || 'supabase',
    supabase_bucket: process.env.SUPABASE_STORAGE_BUCKET,
  },
  job: {
    cron_job: process.env.CRONJOB,
  },
  email: {
    smtp_server: process.env.SMTP_SERVER,
    smtp_username: process.env.SMTP_USERNAME,
    smtp_password: process.env.SMTP_PASSWORD,
    smtp_port: process.env.SMTP_PORT,
    smtp_email: process.env.SMTP_EMAIL,
  },
  lock: {
    gps_timer: process.env.GPS_TIMER,
    hbt_timer: process.env.HBT_TIMER,
    minute_ready_lock: process.env.MINUTES_READY_LOCK,
    position_interval: process.env.POSITION_INTERVAL,
    startrent_block_radius: process.env.STARTRENT_BLOCK_RADIUS,
    endrent_block_radius: process.env.ENDRENT_BLOCK_RADIUS,
  },
  redis: {
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT,
    password: process.env.REDIS_PASSWORD,
  },
  stringee_api_url: process.env.STRINGEE_API_URL,
  stringee_id_key: process.env.STRINGEE_ID_KEY,
  stringee_secret_key: process.env.STRINGEE_SECRET_KEY,
  stringee_brandname: process.env.STRINGEE_BRANDNAME,
});
