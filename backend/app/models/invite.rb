class Invite < ApplicationRecord
  belongs_to :meeting
  belongs_to :sender,    class_name: "User"
  belongs_to :recipient, class_name: "User"

  validates :status, inclusion: { in: %w[pending accepted declined] }

  scope :pending,  -> { where(status: "pending") }
  scope :received, ->(user) { where(recipient: user) }

  def accept!  = update!(status: "accepted")
  def decline! = update!(status: "declined")
end
