require "active_support/core_ext/integer/time"

Rails.application.configure do
  config.enable_reloading = true
  config.eager_load = false
  config.consider_all_requests_local = true

  # Clear host whitelist — allows Docker service name, localhost, and any
  # LAN IP set in OAUTH_REDIRECT_BASE without extra config.
  config.hosts.clear

  config.action_cable.disable_request_forgery_protection = true

  config.active_record.migration_error = :page_load
  config.active_record.verbose_query_logs = true
  config.log_level = :debug
end
