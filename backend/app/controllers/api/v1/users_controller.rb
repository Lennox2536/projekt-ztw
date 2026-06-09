module Api
  module V1
    class UsersController < ApplicationController
      def index
        users = User.where.not(id: current_user.id).order(:name)
        render json: users.map { |u| user_json(u) }
      end

      private

      def user_json(u)
        { id: u.id, name: u.name, email: u.email, avatar_url: u.avatar_url }
      end
    end
  end
end
