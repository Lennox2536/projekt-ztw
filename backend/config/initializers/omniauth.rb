# Allow GET-initiated OAuth (window.location.href redirect from the login button).
OmniAuth.config.allowed_request_methods = %i[get post]
OmniAuth.config.silence_get_warning     = true

# Force the OAuth callback URL to use the public-facing host, not the Docker
# internal service name (backend:3000) that Vite's changeOrigin proxy sends.
OmniAuth.config.full_host = ENV.fetch("OAUTH_REDIRECT_BASE", "http://localhost:3000")
