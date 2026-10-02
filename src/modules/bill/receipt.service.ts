import User from '@modules/user/entities/user.entity';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as dayjs from 'dayjs';
import { I18nService } from 'nestjs-i18n';
import { Repository } from 'typeorm';
import { BillAction } from './bill.constant';
import Bill from './entities/bill.entity';

/**
 * pdfkit là CommonJS thuần (`export =` trong @types/pdfkit). tsconfig của
 * dự án KHÔNG bật esModuleInterop nên default import sẽ emit `.default`
 * access hỏng lúc runtime (allowSyntheticDefaultImports chỉ im lỗi kiểu).
 * Resolve class qua require; kiểu dựng thử lấy từ namespace global
 * PDFKit (interface PDFKit.PDFDocument khai báo sẵn `new(...)`).
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const PDFDocument = require('pdfkit') as PDFKit.PDFDocument;

const MARGIN = 50;
// A4 portrait: 595.28 x 841.89 pt
const PAGE_WIDTH = 595.28;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const LABEL_WIDTH = 220;

/**
 * Task 2.7 — biên lai PDF cho chuyến đi (bill PAY_RENT).
 *
 * QUYẾT ĐỊNH FONT (đã chốt khi thiết kế task): font mặc định của pdfkit
 * (Helvetica) chỉ hỗ trợ WinAnsi nên glyph tiếng Việt có dấu sẽ lỗi.
 * Vì vậy TOÀN BỘ text của PDF viết KHÔNG DẤU: label tĩnh gõ sẵn không
 * dấu, dữ liệu động (tên user, tên trạm, tên xe...) được chuẩn hóa về
 * ASCII bằng `ascii()` — NFD + bỏ dấu tổ hợp + đ→d.
 */
@Injectable()
export class ReceiptService {
  constructor(
    @InjectRepository(Bill)
    private billRepository: Repository<Bill>,
    private readonly i18n: I18nService,
  ) {}

  /**
   * Biên lai chuyến đi cho chủ hóa đơn. `billId` là id HÓA ĐƠN (trùng
   * param của GET /bill/:id/receipt); hóa đơn không liên quan chuyến đi
   * (không rentId) bị từ chối, và nếu caller truyền hóa đơn phụ của
   * chuyến (REFUND / CANCEL_PENDING_RENT...) thì dùng lại hóa đơn
   * PAY_RENT của cùng chuyến — biên lai chuyến đi là PAY_RENT.
   */
  async generateTripReceipt(
    billId: number,
    requester: User,
    lang: string,
  ): Promise<Buffer> {
    const bill = await this.loadTripBill(billId, lang);

    if (!requester || +bill.userId !== +requester.id) {
      throw new ForbiddenException(
        await this.i18n.t('bill.notOwner', { lang }),
      );
    }

    return this.buildTripReceiptPdf(bill);
  }

  /** Biên lai chuyến đi cho admin (VIEW_BILL) — không kiểm ownership. */
  async generateTripReceiptForAdmin(
    billId: number,
    lang: string,
  ): Promise<Buffer> {
    const bill = await this.loadTripBill(billId, lang);

    return this.buildTripReceiptPdf(bill);
  }

  private async loadTripBill(billId: number, lang: string): Promise<Bill> {
    const relations = [
      'user',
      'payment',
      'rent',
      'rent.bicycle',
      'rent.stationStart',
      'rent.stationEnd',
      'rent.ticket',
      'rent.ticket.ticket',
    ];

    const bill = await this.billRepository.findOne({
      where: { id: billId },
      relations,
    });
    if (!bill) {
      const message: string = await this.i18n.t('bill.notFound', { lang });
      throw new BadRequestException(message);
    }
    if (!bill.rentId) {
      const message: string = await this.i18n.t('bill.notTripBill', { lang });
      throw new BadRequestException(message);
    }
    if (bill.action !== BillAction.PAY_RENT) {
      const payRentBill = await this.billRepository.findOne({
        where: { rentId: bill.rentId, action: BillAction.PAY_RENT },
        relations,
      });
      if (!payRentBill) {
        const message: string = await this.i18n.t('bill.notTripBill', {
          lang,
        });
        throw new BadRequestException(message);
      }

      return payRentBill;
    }

    return bill;
  }

  /** Vẽ PDF 1 trang A4 và gom stream thành Buffer. */
  private buildTripReceiptPdf(bill: Bill): Promise<Buffer> {
    const doc: PDFKit.PDFDocument = new PDFDocument({
      size: 'A4',
      margin: MARGIN,
    });

    const chunks: Buffer[] = [];
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    const rent = bill.rent;
    const user = bill.user;
    const bicycle = rent?.bicycle;
    const ticket = rent?.ticket?.ticket;

    const money = (value: number | null | undefined): string =>
      `${Number(value ?? 0).toLocaleString('en-US')} diem`;
    const time = (value: Date | string | null | undefined): string =>
      value ? dayjs(value).format('DD/MM/YYYY HH:mm:ss') : '-';

    let y = MARGIN;
    const row = (label: string, value: string, emphasize = false): void => {
      doc
        .font(emphasize ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(10)
        .fillColor(emphasize ? '#111111' : '#555555')
        .text(this.ascii(label), MARGIN, y, {
          width: LABEL_WIDTH - 12,
          lineBreak: false,
        });
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor('#111111')
        .text(this.ascii(value), MARGIN + LABEL_WIDTH, y, {
          width: CONTENT_WIDTH - LABEL_WIDTH,
          lineBreak: false,
        });
      y += 16;
    };
    const section = (title: string): void => {
      y += 10;
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#333333')
        .text(this.ascii(title), MARGIN, y);
      y += 18;
    };
    const divider = (): void => {
      y += 6;
      doc
        .moveTo(MARGIN, y)
        .lineTo(MARGIN + CONTENT_WIDTH, y)
        .lineWidth(0.75)
        .strokeColor('#cccccc')
        .stroke();
      y += 12;
    };

    // ===== Header =====
    doc
      .font('Helvetica-Bold')
      .fontSize(18)
      .fillColor('#111111')
      .text('ViVuBike', MARGIN, y);
    doc
      .font('Helvetica')
      .fontSize(11)
      .fillColor('#555555')
      .text('BIEN LAI CHUYEN DI - TRIP RECEIPT', MARGIN, y + 24);
    y += 46;
    divider();

    // ===== Thông tin chuyến đi =====
    section('THONG TIN CHUYEN DI (TRIP INFO)');
    row('Ma chuyen (Rent ID)', `#${rent.id}`);
    row('Ma tham chieu (Reference no.)', bill.payment?.referenceNumber ?? '-');
    row('Khach hang (Customer)', user?.fullName);
    row('Dien thoai (Phone)', user?.phone);
    row('Xe (Bicycle)', bicycle?.name);
    row('Bien so xe (License plate)', bicycle?.licensePlate);
    row('Loai ve (Ticket)', ticket ? `${ticket.name} (${ticket.type})` : '-');
    row('Tram di (Start station)', rent.stationStart?.name);
    row('Tram tra (End station)', rent.stationEnd?.name);
    row('Bat dau (Start time)', time(rent.startTime));
    row('Tra xe (Return time)', time(rent.returnTime));
    row('Thoi gian thue (Duration)', `${rent.totalRentMinutes ?? 0} phut`);

    // ===== Thanh toán =====
    section('THANH TOAN (PAYMENT)');
    row('Phi co ban (Base points)', money(bill.ticket_price));
    row('Phi qua gio (Overtime points)', money(bill.amount));
    divider();
    row('TONG DIEM (TOTAL POINTS)', money(bill.points), true);

    // ===== Footer =====
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#999999')
      .text(
        this.ascii(
          `Bien lai duoc tao tu dong boi he thong ViVuBike luc ${time(
            new Date(),
          )} - Ma hoa don: #${bill.id}`,
        ),
        MARGIN,
        810,
      );

    doc.end();

    return done;
  }

  /**
   * Chuẩn hóa dữ liệu động về ASCII không dấu (xem ghi chú font ở đầu
   * file): NFD + bỏ dấu tổ hợp, đ→d.
   */
  private ascii(input: string | number | null | undefined): string {
    if (input === null || input === undefined) return '-';

    return String(input)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
  }
}
