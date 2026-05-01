-- Create schema
CREATE SCHEMA IF NOT EXISTS tiny_u;

CREATE TABLE tiny_u.Users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(255) NULL ,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tiny_u.URLs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    original_url TEXT NOT NULL,
    short_code VARCHAR(10) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES tiny_u.Users(id) ON DELETE CASCADE
);

CREATE TABLE tiny_u.AccessLogs (
    id BIGSERIAL PRIMARY KEY,
    url_id BIGINT NOT NULL,
    access_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45),
    user_agent TEXT,
    FOREIGN KEY (url_id) REFERENCES tiny_u.URLs(id) ON DELETE CASCADE
);

-- Create indexes for performance
CREATE INDEX idx_urls_short_code ON tiny_u.URLs(short_code);
CREATE INDEX idx_urls_user_id ON tiny_u.URLs(user_id);
CREATE INDEX idx_users_email ON tiny_u.Users(email);
CREATE INDEX idx_access_logs_url_id ON tiny_u.AccessLogs(url_id);
CREATE INDEX idx_access_logs_access_time ON tiny_u.AccessLogs(access_time);

-- Create sequences for replication
ALTER TABLE tiny_u.Users REPLICA IDENTITY FULL;
ALTER TABLE tiny_u.URLs REPLICA IDENTITY FULL;
ALTER TABLE tiny_u.AccessLogs REPLICA IDENTITY FULL;



