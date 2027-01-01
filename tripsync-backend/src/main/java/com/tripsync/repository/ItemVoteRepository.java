package com.tripsync.repository;

import com.tripsync.domain.ItemVote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ItemVoteRepository extends JpaRepository<ItemVote, Long> {
    Optional<ItemVote> findByItemIdAndUserId(Long itemId, Long userId);
    List<ItemVote> findByUserId(Long userId);
}
