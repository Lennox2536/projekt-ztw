class MeetingChannel < ApplicationCable::Channel
  def subscribed
    @meeting = Meeting.find_by(id: params[:meeting_id])
    return reject unless current_user && @meeting
    stream_from "meeting:#{@meeting.id}"
  end

  def unsubscribed
    return unless @meeting
    record_leave
    broadcast_presence("left")
  end

  def joined(_data)
    record_join
    broadcast_presence("joined")
  end

  def signal(data)
    return unless %w[offer answer ice_candidate].include?(data["type"])

    ActionCable.server.broadcast("meeting:#{@meeting.id}", {
      type:         data["type"],
      payload:      data["payload"],
      from_user_id: current_user.id
    })
  end

  private

  def record_join
    role = @meeting.host_id == current_user.id ? "host" : "participant"
    participant = @meeting.meeting_participants.find_or_initialize_by(user: current_user)
    participant.assign_attributes(status: "joined", role: role, joined_at: Time.current)
    participant.save!
    @meeting.update_column(:status, "active") if @meeting.status == "scheduled"
  rescue => e
    Rails.logger.error "MeetingChannel#joined record_join: #{e.class}: #{e.message}"
  end

  def record_leave
    @meeting.meeting_participants.find_by(user: current_user)&.leave!
  rescue => e
    Rails.logger.error "MeetingChannel#unsubscribed record_leave: #{e.class}: #{e.message}"
  end

  def broadcast_presence(event)
    ActionCable.server.broadcast("meeting:#{@meeting.id}", {
      type:       "presence",
      event:      event,
      user_id:    current_user.id,
      user_name:  current_user.name,
      avatar_url: current_user.avatar_url
    })
  rescue => e
    Rails.logger.error "MeetingChannel broadcast_presence(#{event}): #{e.class}: #{e.message}"
  end
end
