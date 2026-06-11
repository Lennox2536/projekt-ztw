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
    transmit_existing_participants
    transmit({ type: "meeting_state", mute_locked: @meeting.mute_locked }) if @meeting.mute_locked
  end

  def chat(data)
    return if data["message"].to_s.strip.empty?
    ActionCable.server.broadcast("meeting:#{@meeting.id}", {
      type:      "chat",
      message:   data["message"].strip,
      user_id:   current_user.id,
      user_name: current_user.name,
      sent_at:   Time.current.iso8601
    })
  end

  def mute_all(_data)
    return unless @meeting.host_id == current_user.id
    @meeting.update_column(:mute_locked, true)
    ActionCable.server.broadcast("meeting:#{@meeting.id}", { type: "host_mute_all" })
  end

  def unmute_all(_data)
    return unless @meeting.host_id == current_user.id
    @meeting.update_column(:mute_locked, false)
    ActionCable.server.broadcast("meeting:#{@meeting.id}", { type: "host_unmute_all" })
  end

  def kick(data)
    return unless @meeting.host_id == current_user.id
    target = @meeting.meeting_participants.find_by(user_id: data["user_id"], status: "joined")
    return unless target
    target.kick!
    ActionCable.server.broadcast("meeting:#{@meeting.id}", {
      type:    "kicked",
      user_id: data["user_id"]
    })
  end

  def signal(data)
    return unless %w[offer answer ice_candidate screen_sharing].include?(data["type"])

    ActionCable.server.broadcast("meeting:#{@meeting.id}", {
      type:         data["type"],
      payload:      data["payload"],
      from_user_id: current_user.id,
      to_user_id:   data["to_user_id"]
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

  def transmit_existing_participants
    existing = @meeting.meeting_participants
      .where(status: "joined")
      .where.not(user_id: current_user.id)
      .includes(:user)
    transmit({
      type:         "presence",
      event:        "existing_participants",
      participants: existing.map { |p| { user_id: p.user_id, user_name: p.user.name, avatar_url: p.user.avatar_url } }
    })
  rescue => e
    Rails.logger.error "MeetingChannel#transmit_existing_participants: #{e.class}: #{e.message}"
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
