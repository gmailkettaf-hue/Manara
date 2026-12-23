export class AdvertisingService {
  constructor(private readonly db: D1Database) {}

  async submitCampaign(campaignId: string, ownerId: string, now = Date.now()): Promise<void> {
    await this.db.batch([
      this.db.prepare("UPDATE advertising_campaigns SET status='pending_review',review_note=NULL,updated_at=? WHERE id=? AND owner_id=?")
        .bind(now, campaignId, ownerId),
      this.db.prepare("UPDATE advertising_creatives SET status='pending_review',review_note=NULL,updated_at=? WHERE campaign_id=?")
        .bind(now, campaignId),
    ]);
  }
}
