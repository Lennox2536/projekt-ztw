class MeetingParticipant < ApplicationRecord
  belongs_to :meeting
  belongs_to :user

  validates :status, inclusion: { in: %w[joined left kicked] }
  validates :role,   inclusion: { in: %w[host participant] }

  def leave!
    update!(status: "left", left_at: Time.current)
  end

  def kick!
    update!(status: "kicked", left_at: Time.current)
  end
end
