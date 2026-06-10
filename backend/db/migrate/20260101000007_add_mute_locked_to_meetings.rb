class AddMuteLockedToMeetings < ActiveRecord::Migration[7.2]
  def change
    add_column :meetings, :mute_locked, :boolean, default: false, null: false
  end
end
