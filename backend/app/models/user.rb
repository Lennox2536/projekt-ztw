class User < ApplicationRecord
  devise :database_authenticatable, :omniauthable,
    omniauth_providers: [:google_oauth2]

  has_many :hosted_meetings,    class_name: "Meeting", foreign_key: :host_id, dependent: :destroy
  has_many :meeting_participants, dependent: :destroy
  has_many :meetings, through: :meeting_participants
  has_many :sent_invites,     class_name: "Invite", foreign_key: :sender_id,    dependent: :destroy
  has_many :received_invites, class_name: "Invite", foreign_key: :recipient_id, dependent: :destroy

  validates :email, presence: true, uniqueness: { case_sensitive: false }

  def self.from_omniauth(auth)
    find_or_initialize_by(provider: auth.provider, uid: auth.uid).tap do |user|
      user.email      = auth.info.email
      user.name       = auth.info.name
      user.avatar_url = auth.info.image
      user.password   = SecureRandom.hex(24) if user.new_record?
      user.save!
    end
  end
end
