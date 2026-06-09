module Api
  module V1
    class SessionsController < ApplicationController
      skip_before_action :authenticate_user!, only: [:destroy]

      def show
        render json: user_json(current_user)
      end

      def destroy
        session.delete(:user_id)
        head :no_content
      end

      private

      def user_json(u)
        { id: u.id, email: u.email, name: u.name, avatar_url: u.avatar_url }
      end
    end
  end
end
