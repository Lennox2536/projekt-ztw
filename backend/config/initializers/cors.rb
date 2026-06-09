Rails.application.config.middleware.insert_before 0, Rack::Cors do
  allow do
    origins do |source, _env|
      allowed = ENV.fetch("ALLOWED_ORIGINS", "http://localhost:5173").split(",").map(&:strip)
      allowed.include?(source)
    end

    resource "*",
      headers:     :any,
      methods:     %i[get post put patch delete options head],
      credentials: true
  end
end
