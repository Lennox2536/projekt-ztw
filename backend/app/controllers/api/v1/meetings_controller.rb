module Api
  module V1
    class MeetingsController < ApplicationController
      before_action :set_meeting, only: %i[show end invites]

      PER_PAGE = 5

      # GET /api/v1/meetings — meetings the current user hosts
      def index
        scope = current_user.hosted_meetings.active_or_scheduled.order(created_at: :desc)

        if params[:page].present?
          page     = [params[:page].to_i, 1].max
          total    = scope.count
          meetings = scope.limit(PER_PAGE).offset((page - 1) * PER_PAGE)
          render json: {
            meetings:    meetings.map { |m| meeting_json(m) },
            meta: {
              page:        page,
              per_page:    PER_PAGE,
              total_count: total,
              total_pages: (total.to_f / PER_PAGE).ceil
            }
          }
        else
          render json: { meetings: scope.map { |m| meeting_json(m) }, meta: nil }
        end
      end

      # POST /api/v1/meetings
      def create
        meeting = current_user.hosted_meetings.build(meeting_params)
        if meeting.save
          render json: meeting_json(meeting), status: :created
        else
          render json: { errors: meeting.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # GET /api/v1/meetings/:id
      def show
        render json: meeting_json(@meeting)
      end

      # GET /api/v1/meetings/:id/invites
      def invites
        allowed = @meeting.host_id == current_user.id ||
                  @meeting.invites.exists?(recipient: current_user)
        return render json: { error: "Forbidden" }, status: :forbidden unless allowed

        render json: @meeting.invites.includes(:recipient).map { |i|
          {
            id:        i.id,
            status:    i.status,
            recipient: { id: i.recipient.id, name: i.recipient.name, avatar_url: i.recipient.avatar_url }
          }
        }
      end

      # POST /api/v1/meetings/:id/end
      def end
        return render json: { error: "Forbidden" }, status: :forbidden unless @meeting.host_id == current_user.id

        @meeting.update!(status: "ended", ended_at: Time.current)
        ActionCable.server.broadcast("meeting:#{@meeting.id}", { type: "meeting_ended" })
        render json: meeting_json(@meeting)
      end

      private

      def set_meeting
        @meeting = Meeting.find(params[:id])
      end

      def meeting_params
        params.require(:meeting).permit(:title, :starts_at, :duration_minutes)
      end

      def meeting_json(m)
        {
          id:               m.id,
          title:            m.title,
          status:           m.status,
          join_token:       m.join_token,
          starts_at:        m.starts_at,
          ended_at:         m.ended_at,
          duration_minutes: m.duration_minutes,
          host: {
            id:         m.host.id,
            name:       m.host.name,
            avatar_url: m.host.avatar_url
          }
        }
      end
    end
  end
end
