Rails.application.routes.draw do
  devise_for :users,
    path: "",
    skip: %i[registrations passwords sessions],
    controllers: { omniauth_callbacks: "auth/omniauth_callbacks" }

  namespace :api do
    namespace :v1 do
      resource  :session,    only: %i[show destroy]
      resources :meetings,   only: %i[index create show] do
        member { post :end }
      end
      get "ice_servers", to: "ice_servers#index"
    end
  end

  get "/up", to: proc { [200, {}, ["ok"]] }
end
