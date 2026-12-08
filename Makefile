install:
	npm install
	$(MAKE) -C frontend install

run:
	$(MAKE) -C frontend run

lint:
	$(MAKE) -C frontend lint

# Builds the production image and serves it on http://localhost:8080
preview:
	docker compose build --pull
	docker compose up --remove-orphans

process:
	$(MAKE) -C data process
