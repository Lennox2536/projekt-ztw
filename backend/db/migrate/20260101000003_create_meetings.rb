class CreateMeetings < ActiveRecord::Migration[7.1]
  def change
    create_table :meetings, id: :uuid, default: -> { "gen_random_uuid()" } do |t|
      t.references :host, null: false, foreign_key: { to_table: :users }, type: :uuid
      t.string  :title,      null: false
      t.string  :status,     null: false, default: "scheduled"
      t.string  :join_token, null: false
      t.datetime :starts_at
      t.datetime :ended_at
      t.timestamps
    end

    add_index :meetings, :join_token, unique: true
    add_index :meetings, :status
  end
end
