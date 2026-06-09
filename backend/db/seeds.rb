fake_users = [
  { name: "Alice Martin",   email: "alice@example.com"   },
  { name: "Bob Chen",       email: "bob@example.com"     },
  { name: "Carol White",    email: "carol@example.com"   },
  { name: "David Kim",      email: "david@example.com"   },
  { name: "Eva Kowalski",   email: "eva@example.com"     },
]

fake_users.each do |attrs|
  User.find_or_create_by(email: attrs[:email]) do |u|
    u.name     = attrs[:name]
    u.provider = "seed"
    u.uid      = attrs[:email]
    u.password = SecureRandom.hex(24)
  end
end

puts "Seeded #{fake_users.size} fake users"
