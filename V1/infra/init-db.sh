#!/bin/bash
set -e

echo "Initializing PostgreSQL database..."

# Wait for PostgreSQL to be ready
until PGPASSWORD=$POSTGRES_PASSWORD psql -h "localhost" -U "$POSTGRES_USER" -d "postgres" -c '\q'; do
  echo 'Waiting for PostgreSQL to be ready...'
  sleep 1
done

echo "PostgreSQL is ready!"

# Check if database exists
if PGPASSWORD=$POSTGRES_PASSWORD psql -h "localhost" -U "$POSTGRES_USER" -d "postgres" -c "SELECT 1 FROM pg_database WHERE datname='mydatabase'" | grep -q 1; then
  echo "Database 'mydatabase' already exists"
else
  echo "Creating database 'mydatabase'..."
  PGPASSWORD=$POSTGRES_PASSWORD psql -h "localhost" -U "$POSTGRES_USER" -d "postgres" -c "CREATE DATABASE mydatabase;"
fi

# Run DDL script
echo "Running DDL script..."
PGPASSWORD=$POSTGRES_PASSWORD psql -h "localhost" -U "$POSTGRES_USER" -d "mydatabase" < /docker-entrypoint-initdb.d/DDL.sql

echo "Database initialization complete!"
