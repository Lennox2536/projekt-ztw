class AddDurationToMeetings < ActiveRecord::Migration[7.2]
  def change
    add_column :meetings, :duration_minutes, :integer, null: false, default: 60
  end
end
