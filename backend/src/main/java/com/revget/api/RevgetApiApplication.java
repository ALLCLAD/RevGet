package com.revget.api;

import io.github.cdimascio.dotenv.Dotenv;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class RevgetApiApplication {

	public static void main(String[] args) {
		// Chargement direct du fichier .env
		try {
			Dotenv dotenv = Dotenv.configure()
					.ignoreIfMissing()
					.load();
			if (dotenv.entries().isEmpty()) {
				dotenv = Dotenv.configure()
						.directory("./backend")
						.ignoreIfMissing()
						.load();
			}
			dotenv.entries().forEach(entry -> {
				if (System.getProperty(entry.getKey()) == null && System.getenv(entry.getKey()) == null) {
					System.setProperty(entry.getKey(), entry.getValue());
				}
			});
		} catch (Exception ignored) {
		}

		SpringApplication.run(RevgetApiApplication.class, args);
	}

}
