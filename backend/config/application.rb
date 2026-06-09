require_relative "boot"

require "rails"
require "active_model/railtie"
require "active_job/railtie"
require "active_record/railtie"
require "action_controller/railtie"
require "action_mailer/railtie"
require "action_cable/engine"
require "rails/test_unit/railtie"

Bundler.require(*Rails.groups)

module Meet
  class Application < Rails::Application
    config.load_defaults 7.1
    config.api_only = true

    # Session + cookies are needed for OAuth and Action Cable auth
    config.middleware.use ActionDispatch::Cookies
    config.middleware.use ActionDispatch::Session::CookieStore,
      key: "_meet_session",
      same_site: :lax,
      secure: Rails.env.production?

    config.action_cable.mount_path = "/cable"
  end
end
