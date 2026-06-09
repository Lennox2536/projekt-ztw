module Api
  module V1
    class InvitesController < ApplicationController
      before_action :set_invite, only: %i[accept decline]

      def index
        invites = current_user.received_invites
          .includes(:meeting, :sender)
          .order(created_at: :desc)
        render json: invites.map { |i| invite_json(i) }
      end

      def create
        recipient_ids = Array(params[:invite][:recipient_ids]).compact.uniq
        return render json: { errors: ["Select at least one recipient"] }, status: :unprocessable_entity if recipient_ids.empty?

        recipients = User.where(id: recipient_ids)
        meeting = current_user.hosted_meetings.build(
          title:            params[:invite][:title],
          starts_at:        params[:invite][:starts_at],
          duration_minutes: params[:invite][:duration_minutes] || 60
        )

        ActiveRecord::Base.transaction do
          meeting.save!
          recipients.each do |recipient|
            meeting.invites.create!(sender: current_user, recipient: recipient)
          end
        end

        render json: { meeting_id: meeting.id }, status: :created
      rescue ActiveRecord::RecordInvalid => e
        render json: { errors: e.record.errors.full_messages }, status: :unprocessable_entity
      end

      def accept
        return render json: { error: "Forbidden" }, status: :forbidden unless @invite.recipient == current_user
        @invite.accept!
        render json: invite_json(@invite)
      end

      def decline
        return render json: { error: "Forbidden" }, status: :forbidden unless @invite.recipient == current_user
        @invite.decline!
        render json: invite_json(@invite)
      end

      private

      def set_invite
        @invite = Invite.find(params[:id])
      end

      def invite_json(i)
        {
          id:        i.id,
          status:    i.status,
          sender:    { id: i.sender.id, name: i.sender.name, avatar_url: i.sender.avatar_url },
          meeting:   {
            id:               i.meeting.id,
            title:            i.meeting.title,
            status:           i.meeting.status,
            starts_at:        i.meeting.starts_at,
            duration_minutes: i.meeting.duration_minutes,
            join_token:       i.meeting.join_token
          },
          created_at: i.created_at
        }
      end
    end
  end
end
