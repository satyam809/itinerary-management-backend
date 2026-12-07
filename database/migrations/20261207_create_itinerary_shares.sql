CREATE TABLE itinerary_shares (
  itineraryId INT UNSIGNED NOT NULL,
  userId VARCHAR(191) NOT NULL,
  role ENUM('view', 'edit') NOT NULL DEFAULT 'view',
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (itineraryId, userId),
  KEY IDX_itinerary_shares_userId (userId),
  CONSTRAINT FK_itinerary_shares_itinerary
    FOREIGN KEY (itineraryId) REFERENCES itineraries (id) ON DELETE CASCADE,
  CONSTRAINT FK_itinerary_shares_user
    FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
);
