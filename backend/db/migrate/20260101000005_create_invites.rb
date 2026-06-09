class CreateInvites < ActiveRecord::Migration[7.2]
  def change
    create_table :invites, id: :uuid do |t|
      t.references :meeting,   null: false, foreign_key: true, type: :uuid
      t.references :sender,    null: false, foreign_key: { to_table: :users }, type: :uuid
      t.references :recipient, null: false, foreign_key: { to_table: :users }, type: :uuid
      t.string :status, null: false, default: "pending"
      t.timestamps
    end

    add_index :invites, [:sender_id, :recipient_id, :meeting_id], unique: true
  end
end
