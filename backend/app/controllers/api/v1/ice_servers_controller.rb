module Api
  module V1
    class IceServersController < ApplicationController
      STUN_URL = "stun:stun.l.google.com:19302"

      def index
        servers = [{ urls: STUN_URL }]
        servers << turn_server if turn_configured?
        render json: { ice_servers: servers }
      end

      private

      def turn_server
        ttl      = ENV.fetch("TURN_TTL", "86400").to_i
        expires  = Time.current.to_i + ttl
        username = "#{expires}:#{current_user.id}"
        secret   = ENV.fetch("TURN_SHARED_SECRET")
        password = Base64.strict_encode64(OpenSSL::HMAC.digest("SHA1", secret, username))
        host     = ENV.fetch("TURN_HOST")

        {
          urls:       ["turn:#{host}:3478", "turn:#{host}:3478?transport=tcp"],
          username:   username,
          credential: password
        }
      end

      def turn_configured?
        ENV["TURN_HOST"].present? && ENV["TURN_SHARED_SECRET"].present?
      end
    end
  end
end
