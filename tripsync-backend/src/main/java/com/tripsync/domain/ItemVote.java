package com.tripsync.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "item_votes", uniqueConstraints = @UniqueConstraint(columnNames = {"item_id", "user_id"}))
public class ItemVote {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "item_id", nullable = false)
    private Long itemId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    public ItemVote() {}
    public ItemVote(Long itemId, Long userId) {
        this.itemId = itemId;
        this.userId = userId;
    }

    public Long getId() { return id; }
    public Long getItemId() { return itemId; }
    public Long getUserId() { return userId; }
}
