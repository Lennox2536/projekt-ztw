class Meeting < ApplicationRecord
  belongs_to :host, class_name: "User"
  has_many :meeting_participants, dependent: :destroy
  has_many :participants, through: :meeting_participants, source: :user
  has_many :invites, dependent: :destroy

  validates :title,  presence: true
  validates :status, inclusion: { in: %w[scheduled active ended] }

  before_validation :generate_join_token, on: :create

  scope :active_or_scheduled, -> { where(status: %w[scheduled active]) }

  private

  def generate_join_token
    self.join_token ||= SecureRandom.alphanumeric(10).upcase
  end
end
