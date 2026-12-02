package com.br.unifor.auth.repository;

import com.br.unifor.auth.model.SessionToken;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface SessionRepository extends MongoRepository<SessionToken, String> {
}