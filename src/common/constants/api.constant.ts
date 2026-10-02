export enum UserApis {
  ADD_USER = 'ADD_USER',
  VIEW_USER = 'VIEW_USER',
  EDIT_USER = 'EDIT_USER',
  DELETE_USER = 'DELETE_USER',
}

export enum RoleApis {
  ADD_ROLE = 'ADD_ROLE',
  VIEW_ROLE = 'VIEW_ROLE',
  EDIT_ROLE = 'EDIT_ROLE',
  DELETE_ROLE = 'DELETE_ROLE',
}

export enum PermissionApis {
  ADD_PERMISSION = 'ADD_PERMISSION',
  VIEW_PERMISSION = 'VIEW_PERMISSION',
  EDIT_PERMISSION = 'EDIT_PERMISSION',
  DELETE_PERMISSION = 'DELETE_PERMISSION',
}

export enum FileApis {
  VIEW_FILE = 'VIEW_FILE',
  DELETE_FILE = 'DELETE_FILE',
}

export enum StationApis {
  ADD_STATION = 'ADD_STATION',
  VIEW_STATION = 'VIEW_STATION',
  EDIT_STATION = 'EDIT_STATION',
  DELETE_STATION = 'DELETE_STATION',
}

export enum BicycleApis {
  ADD_BICYCLE = 'ADD_BICYCLE',
  VIEW_BICYCLE = 'VIEW_BICYCLE',
  EDIT_BICYCLE = 'EDIT_BICYCLE',
  DELETE_BICYCLE = 'DELETE_BICYCLE',
}

export enum ProjectApis {
  ADD_PROJECT = 'ADD_PROJECT',
  VIEW_PROJECT = 'VIEW_PROJECT',
  EDIT_PROJECT = 'EDIT_PROJECT',
  DELETE_PROJECT = 'DELETE_PROJECT',
}

export enum TicketApis {
  VIEW_TICKET = 'VIEW_TICKET',
  EDIT_TICKET = 'EDIT_TICKET',
}

export enum RentApis {
  VIEW_RENT = 'VIEW_RENT',
  EDIT_RENT = 'EDIT_RENT',
  DELETE_RENT = 'DELETE_RENT',
}

export enum KycApis {
  ADD_KYC = 'ADD_KYC',
  VIEW_KYC = 'VIEW_KYC',
  EDIT_KYC = 'EDIT_KYC',
  DELETE_KYC = 'DELETE_KYC',
}

export enum NewsApis {
  ADD_NEWS = 'ADD_NEWS',
  VIEW_NEWS = 'VIEW_NEWS',
  EDIT_NEWS = 'EDIT_NEWS',
  DELETE_NEWS = 'DELETE_NEWS',
}

export enum GuideApis {
  ADD_GUIDE = 'ADD_GUIDE',
  VIEW_GUIDE = 'VIEW_GUIDE',
  EDIT_GUIDE = 'EDIT_GUIDE',
  DELETE_GUIDE = 'DELETE_GUIDE',
}

export enum LockApis {
  ADD_LOCK = 'ADD_LOCK',
  VIEW_LOCK = 'VIEW_LOCK',
  EDIT_LOCK = 'EDIT_LOCK',
  DELETE_LOCK = 'DELETE_LOCK',
}

export enum FaqApis {
  ADD_FAQ = 'ADD_FAQ',
  VIEW_FAQ = 'VIEW_FAQ',
  EDIT_FAQ = 'EDIT_FAQ',
  DELETE_FAQ = 'DELETE_FAQ',
}

export enum BillApis {
  VIEW_BILL = 'VIEW_BILL',
  ADD_BILL = 'ADD_BILL',
  EDIT_BILL = 'EDIT_BILL',
}

export enum RatingApis {
  VIEW_RATING = 'VIEW_RATING',
  EDIT_RATING = 'EDIT_RATING',
  DELETE_RATING = 'DELETE_RATING',
}

export enum CouponApis {
  ADD_TEMPLATE = 'ADD_TEMPLATE',
  VIEW_TEMPLATE = 'VIEW_TEMPLATE',
  EDIT_TEMPLATE = 'EDIT_TEMPLATE',
  DELETE_TEMPLATE = 'DELETE_TEMPLATE',

  SEND_COUPON = 'SEND_COUPON',
}

export enum NotificationApis {
  ADD_TOPIC = 'ADD_TOPIC',
  VIEW_TOPIC = 'VIEW_TOPIC',
  EDIT_TOPIC = 'EDIT_TOPIC',
  DELETE_TOPIC = 'DELETE_TOPIC',

  ADD_TEMPLATE = 'ADD_TEMPLATE',
  VIEW_TEMPLATE = 'VIEW_TEMPLATE',
  EDIT_TEMPLATE = 'EDIT_TEMPLATE',
  DELETE_TEMPLATE = 'DELETE_TEMPLATE',

  SEND_NOTICE = 'SEND_NOTICE',
}

export enum PaymentMethodApis {
  ADD_PAYMENT_METHOD = 'ADD_PAYMENT_METHOD',
  VIEW_PAYMENT_METHOD = 'VIEW_PAYMENT_METHOD',
  EDIT_PAYMENT_METHOD = 'EDIT_PAYMENT_METHOD',
  DELETE_PAYMENT_METHOD = 'DELETE_PAYMENT_METHOD',
  REFUND_PAYMENT = 'REFUND_PAYMENT',
}

export enum ReportIncidentApis {
  ADD_REPORT_INCIDENT = 'ADD_REPORT_INCIDENT',
  VIEW_REPORT_INCIDENT = 'VIEW_REPORT_INCIDENT',
  EDIT_REPORT_INCIDENT = 'EDIT_REPORT_INCIDENT',
  DELETE_REPORT_INCIDENT = 'DELETE_REPORT_INCIDENT',
}

export enum SIMApis {
  ADD_SIM = 'ADD_SIM',
  VIEW_SIM = 'VIEW_SIM',
  EDIT_SIM = 'EDIT_SIM',
  DELETE_SIM = 'DELETE_SIM',
}

export enum StatisticApis {
  VIEW_STATISTIC = 'VIEW_STATISTIC',
}

export const apis: string[] = [
  ...Object.values(UserApis),
  ...Object.values(RoleApis),
  ...Object.values(PermissionApis),
  ...Object.values(FileApis),
  ...Object.values(StationApis),
  ...Object.values(BicycleApis),
  ...Object.values(ProjectApis),
  ...Object.values(TicketApis),
  ...Object.values(RentApis),
  ...Object.values(FaqApis),
  ...Object.values(NewsApis),
  ...Object.values(GuideApis),
  ...Object.values(BillApis),
  ...Object.values(RatingApis),
  ...Object.values(NotificationApis),
  ...Object.values(CouponApis),
  ...Object.values(KycApis),
  ...Object.values(PaymentMethodApis),
  ...Object.values(ReportIncidentApis),
  ...Object.values(LockApis),
  ...Object.values(SIMApis),
  ...Object.values(StatisticApis),
];

export const AllApiRequiredPermission = [
  {
    groupKey: 'User',
    groupValue: 'Quản lý người dùng',
    apis: [
      { key: 'ADD_USER', value: 'Thêm mới' },
      { key: 'VIEW_USER', value: 'Xem' },
      { key: 'EDIT_USER', value: 'Sửa' },
      { key: 'DELETE_USER', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Role',
    groupValue: 'Quản lý nhóm quyền',
    apis: [
      { key: 'ADD_ROLE', value: 'Thêm mới' },
      { key: 'VIEW_ROLE', value: 'Xem' },
      { key: 'EDIT_ROLE', value: 'Sửa' },
      { key: 'DELETE_ROLE', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Permission',
    groupValue: 'Quản lý phân quyền',
    apis: [
      { key: 'ADD_PERMISSION', value: 'Thêm mới' },
      { key: 'VIEW_PERMISSION', value: 'Xem' },
      { key: 'EDIT_PERMISSION', value: 'Sửa' },
      { key: 'DELETE_PERMISSION', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Station',
    groupValue: 'Quản lý trạm xe',
    apis: [
      { key: 'ADD_STATION', value: 'Thêm mới' },
      { key: 'VIEW_STATION', value: 'Xem' },
      { key: 'EDIT_STATION', value: 'Sửa' },
      { key: 'DELETE_STATION', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Bicycle',
    groupValue: 'Quản lý xe',
    apis: [
      { key: 'ADD_BICYCLE', value: 'Thêm mới' },
      { key: 'VIEW_BICYCLE', value: 'Xem' },
      { key: 'EDIT_BICYCLE', value: 'Sửa' },
      { key: 'DELETE_BICYCLE', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Project',
    groupValue: 'Quản lý dự án',
    apis: [
      { key: 'ADD_PROJECT', value: 'Thêm mới' },
      { key: 'VIEW_PROJECT', value: 'Xem' },
      { key: 'EDIT_PROJECT', value: 'Sửa' },
      { key: 'DELETE_PROJECT', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Ticket',
    groupValue: 'Quản lý vé xe',
    apis: [
      // { key: 'ADD_TICKET', value: 'Thêm mới' },
      { key: 'VIEW_TICKET', value: 'Xem' },
      { key: 'EDIT_TICKET', value: 'Sửa' },
      // { key: 'DELETE_TICKET', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Rent',
    groupValue: 'Quản lý thuê xe',
    apis: [
      // { key: 'ADD_RENT', value: 'Thêm mới' },
      { key: 'VIEW_RENT', value: 'Xem' },
      { key: 'EDIT_RENT', value: 'Sửa' },
      { key: 'DELETE_RENT', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'File',
    groupValue: 'Quản lý file',
    apis: [
      // { key: 'ADD_FILE', value: 'Thêm mới' },
      { key: 'VIEW_FILE', value: 'Xem' },
      // { key: 'EDIT_FILE', value: 'Sửa' },
      { key: 'DELETE_FILE', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Faq',
    groupValue: 'Quản lý câu hỏi & trả lời',
    apis: [
      { key: 'ADD_FAQ', value: 'Thêm mới' },
      { key: 'VIEW_FAQ', value: 'Xem' },
      { key: 'EDIT_FAQ', value: 'Sửa' },
      { key: 'DELETE_FAQ', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'News',
    groupValue: 'Quản lý tin tức',
    apis: [
      { key: 'ADD_NEWS', value: 'Thêm mới' },
      { key: 'VIEW_NEWS', value: 'Xem' },
      { key: 'EDIT_NEWS', value: 'Sửa' },
      { key: 'DELETE_NEWS', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Guide',
    groupValue: 'Quản lý hướng dẫn',
    apis: [
      { key: 'ADD_GUIDE', value: 'Thêm mới' },
      { key: 'VIEW_GUIDE', value: 'Xem' },
      { key: 'EDIT_GUIDE', value: 'Sửa' },
      { key: 'DELETE_GUIDE', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Lock',
    groupValue: 'Quản lý khóa',
    apis: [
      { key: 'ADD_LOCK', value: 'Thêm mới' },
      { key: 'VIEW_LOCK', value: 'Xem' },
      { key: 'EDIT_LOCK', value: 'Sửa' },
      { key: 'DELETE_LOCK', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Bill',
    groupValue: 'Quản lý hóa đơn',
    apis: [
      { key: 'ADD_BILL', value: 'Thêm mới' },
      { key: 'VIEW_BILL', value: 'Xem' },
      { key: 'EDIT_BILL', value: 'Sửa' },
      // { key: 'DELETE_BILL', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Rating',
    groupValue: 'Quản lý đánh giá',
    apis: [
      { key: 'ADD_RATING', value: 'Thêm mới' },
      { key: 'VIEW_RATING', value: 'Xem' },
      { key: 'EDIT_RATING', value: 'Sửa' },
      // { key: 'DELETE_RATING', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Notification',
    groupValue: 'Quản lý thông báo',
    apis: [
      { key: 'ADD_TOPIC', value: 'Thêm mới chủ đề thông báo' },
      { key: 'VIEW_TOPIC', value: 'Xem chủ đề thông báo' },
      { key: 'EDIT_TOPIC', value: 'Sửa chủ đề thông báo' },
      { key: 'DELETE_TOPIC', value: 'Xóa chủ đề thông báo' },
      { key: 'ADD_TEMPLATE', value: 'Thêm mới mẫu thông báo' },
      { key: 'VIEW_TEMPLATE', value: 'Xem mẫu thông báo' },
      { key: 'EDIT_TEMPLATE', value: 'Sửa mẫu thông báo' },
      { key: 'DELETE_TEMPLATE', value: 'Xóa mẫu thông báo' },
      { key: 'SEND_NOTICE', value: 'Gửi thông báo' },
    ],
  },
  {
    groupKey: 'Coupon',
    groupValue: 'Quản lý khuyễn mãi',
    apis: [
      { key: 'ADD_TEMPLATE', value: 'Thêm mới mẫu khuyến mãi' },
      { key: 'VIEW_TEMPLATE', value: 'Xem mẫu khuyến mãi' },
      { key: 'EDIT_TEMPLATE', value: 'Sửa mẫu khuyến mãi' },
      { key: 'DELETE_TEMPLATE', value: 'Xóa mẫu khuyến mãi' },
      { key: 'SEND_COUPON', value: 'Tặng khuyến mãi' },
    ],
  },
  {
    groupKey: 'Kyc',
    groupValue: 'Quản lý xác thực',
    apis: [
      { key: 'ADD_KYC', value: 'Thêm mới' },
      { key: 'VIEW_KYC', value: 'Xem' },
      { key: 'EDIT_KYC', value: 'Sửa' },
      { key: 'DELETE_KYC', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'PaymentMethod',
    groupValue: 'Quản lý phương thức thanh toán',
    apis: [
      { key: 'ADD_PAYMENT_METHOD', value: 'Thêm mới' },
      { key: 'VIEW_PAYMENT_METHOD', value: 'Xem' },
      { key: 'EDIT_PAYMENT_METHOD', value: 'Sửa' },
      { key: 'DELETE_PAYMENT_METHOD', value: 'Xóa' },
      { key: 'REFUND_PAYMENT', value: 'Hoàn tiền giao dịch' },
    ],
  },
  {
    groupKey: 'ReportIncident',
    groupValue: 'Quản lý báo cáo sự cố',
    apis: [
      { key: 'ADD_REPORT_INCIDENT', value: 'Thêm mới' },
      { key: 'VIEW_REPORT_INCIDENT', value: 'Xem' },
      { key: 'EDIT_REPORT_INCIDENT', value: 'Sửa' },
      { key: 'DELETE_REPORT_INCIDENT', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'SIM',
    groupValue: 'Quản lý SIM',
    apis: [
      { key: 'ADD_SIM', value: 'Thêm mới' },
      { key: 'VIEW_SIM', value: 'Xem' },
      { key: 'EDIT_SIM', value: 'Sửa' },
      { key: 'DELETE_SIM', value: 'Xóa' },
    ],
  },
  {
    groupKey: 'Statistic',
    groupValue: 'Quản lý thống kê & báo cáo',
    apis: [{ key: 'VIEW_STATISTIC', value: 'Xem' }],
  },
];
