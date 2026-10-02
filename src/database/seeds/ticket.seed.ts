import Ticket from '@modules/ticket/entities/ticket.entity';
import {
  DEFAULT_PRICE,
  MONTH_TICKET_PRICE,
  TicketType,
} from '@modules/ticket/ticket.constant';
import { Connection } from 'typeorm';

/**
 * Seed one ticket per TicketType (DAY, BLOCK, MONTH).
 * Create-if-missing by `type`; an existing ticket is left untouched so
 * admin-adjusted prices survive a re-seed. Defaults lifted from the
 * former TicketService boot seeder.
 *
 * Task 2.6 — MONTH joins the loop: giá 300000, cùng shape vé BLOCK
 * (50 phút gốc, 1000 điểm / 5 phút quá giờ).
 */
const DEFAULT_PRICE_BY_TYPE: Record<TicketType, number> = {
  [TicketType.DAY]: DEFAULT_PRICE,
  [TicketType.BLOCK]: DEFAULT_PRICE,
  [TicketType.MONTH]: MONTH_TICKET_PRICE,
};

const DEFAULT_NAME_BY_TYPE: Record<TicketType, string> = {
  [TicketType.DAY]: 'Vé ngày',
  [TicketType.BLOCK]: 'Vé block',
  [TicketType.MONTH]: 'Vé tháng',
};

export class TicketSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const repo = connection.getRepository(Ticket);

    let inserted = 0;
    let skipped = 0;

    for (const type of Object.values(TicketType)) {
      const ticket: Ticket = await repo.findOne({ where: { type } });
      if (ticket) {
        skipped++;
        continue;
      }

      const nTicket: Ticket = new Ticket();
      nTicket.name = DEFAULT_NAME_BY_TYPE[type];
      nTicket.type = type;
      nTicket.price = DEFAULT_PRICE_BY_TYPE[type];
      nTicket.minutesForOriginalPrice = 50;
      nTicket.overTimePrice = 1000;
      nTicket.minutesForOverTimePrice = 5;

      await repo.save(nTicket);
      inserted++;
    }

    return { inserted, updated: 0, skipped };
  }
}
