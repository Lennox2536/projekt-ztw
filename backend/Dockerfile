FROM ruby:3.2.4-slim

RUN apt-get update -qq && apt-get install -y \
  build-essential \
  libpq-dev \
  git \
  curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install gems as a cached layer — only rebuilds when Gemfile changes
COPY Gemfile Gemfile.lock* ./
RUN bundle config set --global retry 5 && bundle install

COPY . .

RUN mkdir -p tmp/pids log

EXPOSE 3000
