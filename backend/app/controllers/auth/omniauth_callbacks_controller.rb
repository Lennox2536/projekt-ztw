module Auth
  class OmniauthCallbacksController < Devise::OmniauthCallbacksController
    skip_before_action :authenticate_user!, raise: false

    def google_oauth2
      @user = User.from_omniauth(request.env["omniauth.auth"])
      session[:user_id] = @user.id
      redirect_to frontend("/dashboard"), allow_other_host: true
    rescue => e
      Rails.logger.error "OAuth error: #{e.class}: #{e.message}"
      redirect_to frontend("/login?error=oauth_failed"), allow_other_host: true
    end

    def failure
      redirect_to frontend("/login?error=#{failure_message}"), allow_other_host: true
    end

    private

    def frontend(path)
      ENV.fetch("FRONTEND_URL", "http://localhost:5173") + path
    end
  end
end
