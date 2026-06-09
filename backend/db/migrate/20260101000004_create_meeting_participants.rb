class CreateMeetingParticipants < ActiveRecord::Migration[7.1]
  def change
    create_table :meeting_participants, id: :uuid, default: -> { "gen_random_uuid()" } do |t|
      t.references :meeting, null: false, foreign_key: true, type: :uuid
      t.references :user,    null: false, foreign_key: true, type: :uuid
      # role: host | participant  — ready for kick/end host-only actions
      t.string :role,   null: false, default: "participant"
      # status: joined | left | kicked
      t.string :status, null: false, default: "joined"
      t.datetime :joined_at
      t.datetime :left_at
      t.timestamps
    end

    add_index :meeting_participants, [:meeting_id, :user_id], unique: true
  end
end
