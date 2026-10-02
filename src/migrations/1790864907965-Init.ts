import { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1790864907965 implements MigrationInterface {
  name = 'Init1790864907965';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "sim" ("id" SERIAL NOT NULL, "phone" character varying NOT NULL, "sim_added_date" TIMESTAMP, "sim_expired_date" TIMESTAMP, "sim_package" character varying, "package_price" integer NOT NULL DEFAULT '0', "package_register" TIMESTAMP, "package_expired" TIMESTAMP, "is_active" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "lockId" integer, CONSTRAINT "UQ_9ba043365f7151c90b9d02c5c0f" UNIQUE ("phone"), CONSTRAINT "REL_6b62c6c2076a73820676cbbd85" UNIQUE ("lockId"), CONSTRAINT "PK_49fb2bc9d3a2b3fd0da14540b56" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "coupon_template" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, "description" character varying NOT NULL DEFAULT '', "code" character varying NOT NULL DEFAULT '7de22e78-e876-4287-bbfc-f4dc765069d7', "discount" integer NOT NULL DEFAULT '0', "startTime" TIMESTAMP NOT NULL, "endTime" TIMESTAMP NOT NULL, "applicable" character varying NOT NULL, "status" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_6db3adb650d54e0db9978cee17b" UNIQUE ("code"), CONSTRAINT "PK_9de09b3abc3fc0f185330f95ce1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "device" ("id" SERIAL NOT NULL, "fcmToken" character varying NOT NULL, "userId" integer, "deviceInfo" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2dc10972aa4e27c01378dad2c72" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "report_incident" ("id" SERIAL NOT NULL, "issueType" text array NOT NULL DEFAULT '{}', "description" character varying NOT NULL DEFAULT '', "status" character varying NOT NULL DEFAULT 'UNRESOLVED', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "bicycleId" integer, "userId" integer, CONSTRAINT "PK_1e95cdee86c27856d8bd0d3e7dd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "file" ("id" SERIAL NOT NULL, "originalname" character varying NOT NULL, "mimetype" character varying NOT NULL, "size" integer NOT NULL, "key" character varying NOT NULL DEFAULT '', "url" character varying NOT NULL DEFAULT '', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "uploadedById" integer, "reportIncidentId" integer, CONSTRAINT "PK_36b46d232307066b3a2c9ea3a1d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "kyc" ("id" SERIAL NOT NULL, "fullName" character varying NOT NULL DEFAULT '', "dateOfBirth" character varying NOT NULL DEFAULT '', "address" character varying NOT NULL DEFAULT '', "countryName" character varying NOT NULL DEFAULT 'Viet Nam', "countryCode" character varying NOT NULL DEFAULT 'VN', "gender" character varying NOT NULL DEFAULT 'MALE', "isVerified" boolean NOT NULL DEFAULT false, "identificationCode" character varying NOT NULL DEFAULT '', "status" character varying NOT NULL DEFAULT 'PENDING', "kycType" character varying NOT NULL DEFAULT 'IDENTIFY_CARD', "frontPhotoId" integer, "backPhotoId" integer, "verifiedAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "userId" integer, "updatedById" integer, CONSTRAINT "REL_c1b532127530f9043fb5a797e1" UNIQUE ("frontPhotoId"), CONSTRAINT "REL_0e1d80763161a33f61850cedcd" UNIQUE ("backPhotoId"), CONSTRAINT "PK_84ab2e81ea9700d29dda719f3be" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "notification" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, "content" character varying NOT NULL DEFAULT '', "isRead" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "userId" integer, CONSTRAINT "PK_705b6c7cdf9b2c2ff7ac7872cb7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_topic" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "description" character varying NOT NULL DEFAULT '', "deleteable" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_85d716e16399718ae28c73c0fbd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_template" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, "content" character varying NOT NULL DEFAULT '', "type" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d2a6ef77141a01b8ac31f514cfc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "permission" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "description" character varying NOT NULL DEFAULT '', "apis" text array NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_240853a0c3353c25fb12434ad33" UNIQUE ("name"), CONSTRAINT "PK_3b8b97af9d9d8807e41e6f48362" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "role" ("id" SERIAL NOT NULL, "name" character varying NOT NULL DEFAULT '', "description" character varying NOT NULL DEFAULT '', "isActive" boolean NOT NULL DEFAULT true, "deleteable" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "PK_b36bcfe02fc8de3c57a8b2391c2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "project" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "description" character varying NOT NULL DEFAULT '', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "PK_4d68b1358bb5b766d3e78f32f57" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "ticket" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "description" character varying NOT NULL DEFAULT '', "price" double precision NOT NULL DEFAULT '0', "minutesForOriginalPrice" integer NOT NULL DEFAULT '50', "overTimePrice" double precision NOT NULL DEFAULT '0', "minutesForOverTimePrice" integer NOT NULL DEFAULT '5', "type" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d9a0835407701eb86f874474b7c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "ticket_user" ("id" SERIAL NOT NULL, "status" character varying NOT NULL DEFAULT 'NOT_USED', "startTime" TIMESTAMP, "endTime" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "userId" integer, "ticketId" integer, "projectId" integer, CONSTRAINT "PK_368610dc3312f9b91e9ace40354" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_ticketUser_userId" ON "ticket_user" ("userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "commune" ("id" SERIAL NOT NULL, "code" character varying NOT NULL, "name" character varying, "districtCode" character varying, CONSTRAINT "UQ_c7da656431051b5e8b730945285" UNIQUE ("code"), CONSTRAINT "PK_bc512eb8412b43c9dc6e2c9e683" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "district" ("id" SERIAL NOT NULL, "code" character varying NOT NULL, "name" character varying, "organizationId" character varying, CONSTRAINT "UQ_fbfe5cb0d22c2be8c9a9fff5b6b" UNIQUE ("code"), CONSTRAINT "PK_ee5cb6fd5223164bb87ea693f1e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "countries" ("id" SERIAL NOT NULL, "code" character varying NOT NULL, "name" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_b47cbb5311bad9c9ae17b8c1eda" UNIQUE ("code"), CONSTRAINT "PK_b2d7006793e8697ab3ae2deff18" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "organization" ("id" SERIAL NOT NULL, "code" character varying NOT NULL, "lat" double precision, "long" double precision, "name" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "countryCode" character varying, CONSTRAINT "UQ_aa6e74e96ed2dddfcf09782110a" UNIQUE ("code"), CONSTRAINT "PK_472c1f99a32def1b0abb219cd67" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "payment_method" ("id" SERIAL NOT NULL, "paymentType" character varying NOT NULL DEFAULT 'VTCPay', "method" character varying NOT NULL DEFAULT '', "intergratedID" integer, "receiverAccount" character varying, "merchantType" character varying NOT NULL DEFAULT 'WEBSITE', "description" character varying NOT NULL DEFAULT '', "display" character varying NOT NULL DEFAULT 'ON', "status" character varying NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "imageId" integer, CONSTRAINT "REL_903b919e86f752f31dd6cc765d" UNIQUE ("imageId"), CONSTRAINT "PK_7744c2b2dd932c9cf42f2b9bc3a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "payment" ("id" SERIAL NOT NULL, "referenceNumber" character varying NOT NULL DEFAULT 'e47fbd57-3e5d-4b66-a5dc-4d855a447a1b', "message" character varying, "transactionID" character varying, "status" character varying NOT NULL DEFAULT 'PENDING', "order_payload" jsonb, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "paymentMethodId" integer, "log_request" character varying, CONSTRAINT "UQ_9ffdaab8d42e004739999bdb9e6" UNIQUE ("referenceNumber"), CONSTRAINT "PK_fcaec7df5adf9cac408c686b2ab" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "payment_evict" ("id" SERIAL NOT NULL, "billId" integer, "paymentId" integer, "fileId" integer, "description" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "REL_bb8d0df814690732af7f338e5a" UNIQUE ("fileId"), CONSTRAINT "REL_3fb7e6752f91e93ea88500e0ab" UNIQUE ("billId"), CONSTRAINT "REL_1acb74ba5c65574375f48b4305" UNIQUE ("paymentId"), CONSTRAINT "PK_48e020ec9ea269bd92c3731a529" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "bill" ("id" SERIAL NOT NULL, "amount" double precision NOT NULL DEFAULT '0', "points" double precision NOT NULL DEFAULT '0', "pointsAfterChange" double precision NOT NULL DEFAULT '0', "promotionPoints" double precision NOT NULL DEFAULT '0', "promotionPointsAfterChange" double precision NOT NULL DEFAULT '0', "debtPoint" double precision NOT NULL DEFAULT '0', "debtPointAfterChange" double precision NOT NULL DEFAULT '0', "ticket_price" double precision NOT NULL DEFAULT '0', "action" character varying NOT NULL, "type" character varying NOT NULL DEFAULT 'BALANCE', "userId" integer, "userShareId" integer, "userReceiverId" integer, "payment_id" integer, "description" character varying, "transactionType" character varying, "rentId" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "createdById" integer, CONSTRAINT "REL_daac59b5f9723aed4b2108d4a5" UNIQUE ("payment_id"), CONSTRAINT "PK_683b47912b8b30fe71d1fa22199" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_bill_userId" ON "bill" ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_bill_userShareId" ON "bill" ("userShareId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_bill_userReceiverId" ON "bill" ("userReceiverId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "otp_session" ("id" SERIAL NOT NULL, "code" character varying NOT NULL, "userId" integer NOT NULL, "isVerified" boolean NOT NULL DEFAULT false, "expiredTime" TIMESTAMP NOT NULL, "timeSent" TIMESTAMP NOT NULL, "wrongCount" integer NOT NULL DEFAULT '0', "type" integer NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_e574ba7d3c7faa01608fe1f5304" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "report" ("id" SERIAL NOT NULL, "overTime" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "rentId" integer, "userId" integer, CONSTRAINT "REL_a4d376fbdcecf9baf0e9d0be53" UNIQUE ("rentId"), CONSTRAINT "PK_99e4d0bea58cba73c57f935a546" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "user" ("id" SERIAL NOT NULL, "phone" character varying NOT NULL, "username" character varying, "email" character varying NOT NULL DEFAULT '', "fullName" character varying NOT NULL DEFAULT '', "points" double precision NOT NULL DEFAULT '0', "promotionPoints" double precision NOT NULL DEFAULT '0', "debtPoints" double precision NOT NULL DEFAULT '0', "dateOfBirth" character varying, "gender" character varying NOT NULL DEFAULT 'MALE', "password" character varying NOT NULL DEFAULT '', "referralCode" character varying, "identificationCode" character varying, "address" character varying NOT NULL DEFAULT '', "refreshToken" character varying NOT NULL DEFAULT '', "status" character varying NOT NULL DEFAULT 'ACTIVE', "lastLogin" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "delete_flag" boolean, "avatarId" integer, "createdById" integer, "countryCode" character varying, "isVerifyPhone" boolean NOT NULL DEFAULT false, "isVerifyKyc" boolean NOT NULL DEFAULT false, CONSTRAINT "UQ_8e1f623798118e629b46a9e6299" UNIQUE ("phone"), CONSTRAINT "UQ_78a916df40e02a9deb1c4b75edb" UNIQUE ("username"), CONSTRAINT "REL_58f5c71eaab331645112cf8cfa" UNIQUE ("avatarId"), CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "rating" ("id" SERIAL NOT NULL, "userId" integer, "rating" integer NOT NULL DEFAULT '5', "message" character varying, "rentId" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "REL_c8792e474299185887c68c81f7" UNIQUE ("rentId"), CONSTRAINT "PK_ecda8ad32645327e4765b43649e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "station" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "description" character varying NOT NULL, "lat" double precision NOT NULL DEFAULT '0', "long" double precision NOT NULL DEFAULT '0', "address" character varying NOT NULL DEFAULT '', "searchAddress" character varying NOT NULL DEFAULT '', "parking" integer NOT NULL DEFAULT '0', "park_limit" integer NOT NULL DEFAULT '0', "openTime" character varying NOT NULL DEFAULT '06:00', "closeTime" character varying NOT NULL DEFAULT '22:00', "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "organizationId" integer, CONSTRAINT "PK_cad1b3e7182ef8df1057b82f6aa" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "tracking" ("id" SERIAL NOT NULL, "lat" double precision, "long" double precision, "address" character varying NOT NULL DEFAULT '', "battery" integer NOT NULL DEFAULT '0', "kilomets" integer NOT NULL DEFAULT '0', "calories" integer NOT NULL DEFAULT '0', "minutes" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "rentId" integer, CONSTRAINT "PK_c6d380f3abe9852840e5aff1439" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "rent" ("id" SERIAL NOT NULL, "points" double precision NOT NULL DEFAULT '0', "userId" integer, "bicycleId" integer, "stationStartId" integer, "stationEndId" integer, "ticketId" integer, "organizationId" integer, "paymentStatus" character varying NOT NULL DEFAULT 'UNPAID', "startTime" TIMESTAMP, "returnTime" TIMESTAMP, "totalRentMinutes" integer NOT NULL DEFAULT '0', "status" character varying NOT NULL DEFAULT 'ACTIVE', "updatedById" integer, "unlock_success" boolean NOT NULL DEFAULT false, "unlocked_at" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "REL_30c9b35027f9da2e63054e262a" UNIQUE ("ticketId"), CONSTRAINT "PK_211f726fd8264e82ff7a2b86ce2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_rent_userId" ON "rent" ("userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "rent-trace" ("id" SERIAL NOT NULL, "user_id" integer, "bicycle_id" integer, "lock_id" integer, "IMEI" character varying NOT NULL DEFAULT '', "rent_id" integer, "lat_user" double precision, "long_user" double precision, "lat_lock" double precision, "long_lock" double precision, "state" character varying, "status" character varying NOT NULL DEFAULT 'IN_PROGESS', "is_unlocked" boolean, "message" character varying, "distance" double precision, "distance_bicycle_station" double precision, "distance_user_bicycle" double precision, "start_time" TIMESTAMP, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_78dcdc9a1666eeeba8d03e55768" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_renttrace_IMEI" ON "rent-trace" ("IMEI") `,
    );
    await queryRunner.query(
      `CREATE TABLE "lock" ("id" SERIAL NOT NULL, "code" character varying NOT NULL DEFAULT '677c8ce2-b5cc-448a-b34b-76f24dbf81ee', "password" character varying NOT NULL DEFAULT '3995cd00-de0e-4558-9f26-b2d521893087', "bluetoothMAC" character varying NOT NULL DEFAULT '14e73b44-cb8b-40f4-9369-d2f5e4670bbb', "IMEI" character varying NOT NULL DEFAULT '73acc99a-baee-4352-a5c5-47452314a137', "battery" integer NOT NULL DEFAULT '0', "isCharge" boolean NOT NULL DEFAULT false, "isActive" boolean NOT NULL DEFAULT true, "isLocked" boolean NOT NULL DEFAULT true, "lastConnectedAt" TIMESTAMP, "lastLockedTime" TIMESTAMP, "lastTurnOnGps" TIMESTAMP, "lat" double precision NOT NULL DEFAULT '0', "long" double precision NOT NULL DEFAULT '0', "attempTurnOnGps" integer NOT NULL DEFAULT '100', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "ready_use" boolean NOT NULL DEFAULT false, "gsmsignal" integer, "lastSignin" TIMESTAMP, "lastUnlockTime" TIMESTAMP, "isNewModel" boolean NOT NULL DEFAULT false, "qrCodeImage" character varying, "bicycleId" integer, "lastHeartbeatSent" TIMESTAMP, "lastPositionSent" TIMESTAMP, "lastLockStatusSent" TIMESTAMP, "lastBeaconSent" TIMESTAMP, CONSTRAINT "UQ_0d3b624f43b9ed211ffd4972db9" UNIQUE ("code"), CONSTRAINT "UQ_0ff42119c791a38c82e9b542a9a" UNIQUE ("bluetoothMAC"), CONSTRAINT "UQ_73935253fa1971507631ac75617" UNIQUE ("IMEI"), CONSTRAINT "PK_b47095fc0260d85601062b8ed1d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "bicycle" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "description" character varying, "licensePlate" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'LOCKED', "isActive" boolean NOT NULL DEFAULT true, "vendor" character varying, "color" character varying, "productionDate" TIMESTAMP, "dateOfUse" TIMESTAMP, "dateOfMaintain" TIMESTAMP, "state" character varying NOT NULL DEFAULT 'STORAGE', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "stationId" integer, CONSTRAINT "UQ_d759d16e80affbd529d939efbb5" UNIQUE ("licensePlate"), CONSTRAINT "PK_db3140253cf4c96b6837d138a86" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_bicycle_licensePlate" ON "bicycle" ("licensePlate") `,
    );
    await queryRunner.query(
      `CREATE TABLE "faq" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, "content" character varying NOT NULL DEFAULT '', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d6f5a52b1a96dd8d0591f9fbc47" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "guide" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, "content" character varying NOT NULL DEFAULT '', "status" character varying NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "thumbnailId" integer, CONSTRAINT "REL_4c7235525a151c930a196341c9" UNIQUE ("thumbnailId"), CONSTRAINT "PK_fe92b4af32150e0580d37eacaef" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "job_register" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "is_process" boolean NOT NULL DEFAULT false, "process_at" TIMESTAMP, "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_47dab1810386978d9eefae8b79e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "news" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, "description" character varying NOT NULL DEFAULT '', "content" character varying NOT NULL DEFAULT '', "status" character varying NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "authorId" integer, CONSTRAINT "PK_39a43dfcb6007180f04aff2357e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_count_request" ("id" SERIAL NOT NULL, "count_req_user_kyc" integer NOT NULL DEFAULT '0', "count_req_user_report" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_267d9ad8af98fb826d8b21dca1c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "log" ("id" SERIAL NOT NULL, "IMEI" character varying, "log_message" jsonb NOT NULL, "protocol" character varying, "isNewModel" boolean, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_350604cbdf991d5930d9e618fbd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_log_IMEI" ON "log" ("IMEI") `);
    await queryRunner.query(
      `CREATE INDEX "idx_log_protocol" ON "log" ("protocol") `,
    );
    await queryRunner.query(
      `CREATE TABLE "system_config" ("id" SERIAL NOT NULL, "minute_position_interval_scan_qr" integer NOT NULL DEFAULT '15', "second_position_interval_scan_qr" integer NOT NULL DEFAULT '10', "second_position_interval_reting" integer NOT NULL DEFAULT '180', "second_position_interval_locked" integer NOT NULL DEFAULT '300', "minute_position_interval_endrent" integer NOT NULL DEFAULT '10', "second_position_interval_endrent" integer NOT NULL DEFAULT '10', "block_distance_station" integer NOT NULL DEFAULT '500', "minute_ready_use_lock" integer NOT NULL DEFAULT '20', "heartbeat_timer" integer NOT NULL DEFAULT '5', "block_distance_rent" integer NOT NULL DEFAULT '20', "block_distance_bicycle_and_station" integer NOT NULL DEFAULT '20', "block_distance_bicycle_in_station" integer NOT NULL DEFAULT '50', "second_resend_otp_phone" integer NOT NULL DEFAULT '120', "minute_block_resend_otp_phone" integer NOT NULL DEFAULT '30', "count_wrong_otp" integer NOT NULL DEFAULT '5', "minute_cancel_pending_rent" integer NOT NULL DEFAULT '5', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_db4e70ac0d27e588176e9bb44a0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "coupon" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, "description" character varying NOT NULL DEFAULT '', "code" character varying NOT NULL, "discount" integer NOT NULL DEFAULT '0', "startTime" TIMESTAMP NOT NULL, "endTime" TIMESTAMP NOT NULL, "status" character varying NOT NULL DEFAULT 'NOT_USED', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "userId" integer, CONSTRAINT "PK_fcbe9d72b60eed35f46dc35a682" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_templates_topics" ("topicId" integer NOT NULL, "templateId" integer NOT NULL, CONSTRAINT "PK_1cd7ac749ce11ddb1d331d48e48" PRIMARY KEY ("topicId", "templateId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_288bd73fe2c2318e8d1fa98e19" ON "notification_templates_topics" ("topicId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f0fd7b3af01f00bc52eae63a40" ON "notification_templates_topics" ("templateId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "role_permission" ("role_id" integer NOT NULL, "permission_id" integer NOT NULL, CONSTRAINT "PK_19a94c31d4960ded0dcd0397759" PRIMARY KEY ("role_id", "permission_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3d0a7155eafd75ddba5a701336" ON "role_permission" ("role_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e3a3ba47b7ca00fd23be4ebd6c" ON "role_permission" ("permission_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "users_roles" ("userId" integer NOT NULL, "roleId" integer NOT NULL, CONSTRAINT "PK_a472bd14ea5d26f611025418d57" PRIMARY KEY ("userId", "roleId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_776b7cf9330802e5ef5a8fb18d" ON "users_roles" ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4fb14631257670efa14b15a3d8" ON "users_roles" ("roleId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "user_organization" ("userId" integer NOT NULL, "organizationId" integer NOT NULL, CONSTRAINT "PK_6e6630567770ae6f0a76d05ce33" PRIMARY KEY ("userId", "organizationId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_29c3c8cc3ea9db22e4a347f4b5" ON "user_organization" ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7143f31467178a6164a42426c1" ON "user_organization" ("organizationId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_users_topics" ("userId" integer NOT NULL, "topicId" integer NOT NULL, CONSTRAINT "PK_f1d43bcd02ff768efaa057a8cb5" PRIMARY KEY ("userId", "topicId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_354c3803c84cb387151b89e46c" ON "notification_users_topics" ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4d4a2071f96d07d8b10a28122b" ON "notification_users_topics" ("topicId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_users_templates" ("userId" integer NOT NULL, "templateId" integer NOT NULL, CONSTRAINT "PK_d1f9b80783f65462978a3fc6388" PRIMARY KEY ("userId", "templateId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_738172635323a829f6d0209c30" ON "notification_users_templates" ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_078027b3176c9c1a57ef802f90" ON "notification_users_templates" ("templateId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "coupon_users_templates" ("userId" integer NOT NULL, "templateId" integer NOT NULL, CONSTRAINT "PK_0372515c7f9fd005a0341d6d94e" PRIMARY KEY ("userId", "templateId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7838203c53993dbbd6cb112504" ON "coupon_users_templates" ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_245e81fc87bcacc08ca3492e6d" ON "coupon_users_templates" ("templateId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "sim" ADD CONSTRAINT "FK_6b62c6c2076a73820676cbbd85a" FOREIGN KEY ("lockId") REFERENCES "lock"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "device" ADD CONSTRAINT "FK_9eb58b0b777dbc2864820228ebc" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "report_incident" ADD CONSTRAINT "FK_3319f663e45006f11e790d88769" FOREIGN KEY ("bicycleId") REFERENCES "bicycle"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "report_incident" ADD CONSTRAINT "FK_08c3957063043d9aa384f365a12" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "file" ADD CONSTRAINT "FK_6d2ab44c0a95eef23d952db9a79" FOREIGN KEY ("uploadedById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "file" ADD CONSTRAINT "FK_428d8076c938de4c392cf8497b1" FOREIGN KEY ("reportIncidentId") REFERENCES "report_incident"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" ADD CONSTRAINT "FK_c1b532127530f9043fb5a797e19" FOREIGN KEY ("frontPhotoId") REFERENCES "file"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" ADD CONSTRAINT "FK_0e1d80763161a33f61850cedcd0" FOREIGN KEY ("backPhotoId") REFERENCES "file"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" ADD CONSTRAINT "FK_ca948073ed4a3ba22030d37b3db" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" ADD CONSTRAINT "FK_2ebc270eaf05f52f1ea3d32a13f" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification" ADD CONSTRAINT "FK_1ced25315eb974b73391fb1c81b" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_user" ADD CONSTRAINT "FK_2aa37356cdff0afd68bd686a76c" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_user" ADD CONSTRAINT "FK_58e9c549a787b4e525335a2c7dd" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_user" ADD CONSTRAINT "FK_f888f48c50e3e879379eff9507b" FOREIGN KEY ("ticketId") REFERENCES "ticket"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "commune" ADD CONSTRAINT "FK_ec11d963556ea208f895286f375" FOREIGN KEY ("districtCode") REFERENCES "district"("code") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "district" ADD CONSTRAINT "FK_87dd4370cb62c04bb9613395571" FOREIGN KEY ("organizationId") REFERENCES "organization"("code") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "organization" ADD CONSTRAINT "FK_ff8f3f8b5a013de0c4ef49c2793" FOREIGN KEY ("countryCode") REFERENCES "countries"("code") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_method" ADD CONSTRAINT "FK_903b919e86f752f31dd6cc765d1" FOREIGN KEY ("imageId") REFERENCES "file"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment" ADD CONSTRAINT "FK_fb76bf2f52ca15e599f50bb34ae" FOREIGN KEY ("paymentMethodId") REFERENCES "payment_method"("id") ON DELETE NO ACTION ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_evict" ADD CONSTRAINT "FK_bb8d0df814690732af7f338e5a1" FOREIGN KEY ("fileId") REFERENCES "file"("id") ON DELETE NO ACTION ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_evict" ADD CONSTRAINT "FK_3fb7e6752f91e93ea88500e0ab4" FOREIGN KEY ("billId") REFERENCES "bill"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_evict" ADD CONSTRAINT "FK_1acb74ba5c65574375f48b43053" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE NO ACTION ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" ADD CONSTRAINT "FK_275fe11db713fd6f9fd62709917" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" ADD CONSTRAINT "FK_fb3ff3bd5bd37da242ad9fbc9c9" FOREIGN KEY ("userShareId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" ADD CONSTRAINT "FK_e19c58142ba4a4d1a8db88b70d6" FOREIGN KEY ("userReceiverId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" ADD CONSTRAINT "FK_daac59b5f9723aed4b2108d4a5c" FOREIGN KEY ("payment_id") REFERENCES "payment"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" ADD CONSTRAINT "FK_32a009d9331d7824069b442e152" FOREIGN KEY ("rentId") REFERENCES "rent"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" ADD CONSTRAINT "FK_b57c9190c5a8b16c4a3f1d5171f" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "otp_session" ADD CONSTRAINT "FK_4458365bcfbac5e01bcffb000b3" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "report" ADD CONSTRAINT "FK_a4d376fbdcecf9baf0e9d0be531" FOREIGN KEY ("rentId") REFERENCES "rent"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "report" ADD CONSTRAINT "FK_e347c56b008c2057c9887e230aa" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD CONSTRAINT "FK_45c0d39d1f9ceeb56942db93cc5" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD CONSTRAINT "FK_58f5c71eaab331645112cf8cfa5" FOREIGN KEY ("avatarId") REFERENCES "file"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD CONSTRAINT "FK_5879d457928036e9c5ec1c4f098" FOREIGN KEY ("countryCode") REFERENCES "countries"("code") ON DELETE NO ACTION ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "rating" ADD CONSTRAINT "FK_a6c53dfc89ba3188b389ef29a62" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rating" ADD CONSTRAINT "FK_c8792e474299185887c68c81f7b" FOREIGN KEY ("rentId") REFERENCES "rent"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "station" ADD CONSTRAINT "FK_fef34886792ecba7a24e146546c" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE NO ACTION ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "tracking" ADD CONSTRAINT "FK_c4aa323f7b896c2bf27eb3a226b" FOREIGN KEY ("rentId") REFERENCES "rent"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ADD CONSTRAINT "FK_49296d11229074f058b7274ae2e" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ADD CONSTRAINT "FK_37bf1d42089b8e204dc4973554e" FOREIGN KEY ("bicycleId") REFERENCES "bicycle"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ADD CONSTRAINT "FK_56256f53bdf10fd9175619c6068" FOREIGN KEY ("stationStartId") REFERENCES "station"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ADD CONSTRAINT "FK_990e62bd59ba5462c844a2814e8" FOREIGN KEY ("stationEndId") REFERENCES "station"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ADD CONSTRAINT "FK_30c9b35027f9da2e63054e262a5" FOREIGN KEY ("ticketId") REFERENCES "ticket_user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ADD CONSTRAINT "FK_be96dc75422a4f74db7fd6d4825" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ADD CONSTRAINT "FK_7db6372e83f527412d1535a0220" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent-trace" ADD CONSTRAINT "FK_67e1ba12113162fe567bdeb54ac" FOREIGN KEY ("rent_id") REFERENCES "rent"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent-trace" ADD CONSTRAINT "FK_a4e6b164b99ca21e921630fa7c6" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent-trace" ADD CONSTRAINT "FK_33e0fb5d27d3e1d142607533dc4" FOREIGN KEY ("bicycle_id") REFERENCES "bicycle"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent-trace" ADD CONSTRAINT "FK_ef863f8e79343ebccc4201145c2" FOREIGN KEY ("lock_id") REFERENCES "lock"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lock" ADD CONSTRAINT "FK_7a968870e0d4d80ec4581de10d0" FOREIGN KEY ("bicycleId") REFERENCES "bicycle"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bicycle" ADD CONSTRAINT "FK_b7e3d4d6d9fd2d801327a6e9af5" FOREIGN KEY ("stationId") REFERENCES "station"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "guide" ADD CONSTRAINT "FK_4c7235525a151c930a196341c95" FOREIGN KEY ("thumbnailId") REFERENCES "file"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "news" ADD CONSTRAINT "FK_18ab67e7662dbc5d45dc53a6e00" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon" ADD CONSTRAINT "FK_03de14bf5e5b4410fced2ca9935" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" ADD CONSTRAINT "FK_288bd73fe2c2318e8d1fa98e199" FOREIGN KEY ("topicId") REFERENCES "notification_topic"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" ADD CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408" FOREIGN KEY ("templateId") REFERENCES "notification_template"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permission" ADD CONSTRAINT "FK_3d0a7155eafd75ddba5a7013368" FOREIGN KEY ("role_id") REFERENCES "role"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permission" ADD CONSTRAINT "FK_e3a3ba47b7ca00fd23be4ebd6cf" FOREIGN KEY ("permission_id") REFERENCES "permission"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "users_roles" ADD CONSTRAINT "FK_776b7cf9330802e5ef5a8fb18dc" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "users_roles" ADD CONSTRAINT "FK_4fb14631257670efa14b15a3d86" FOREIGN KEY ("roleId") REFERENCES "role"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_organization" ADD CONSTRAINT "FK_29c3c8cc3ea9db22e4a347f4b5a" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_organization" ADD CONSTRAINT "FK_7143f31467178a6164a42426c15" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_users_topics" ADD CONSTRAINT "FK_354c3803c84cb387151b89e46cb" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_users_topics" ADD CONSTRAINT "FK_4d4a2071f96d07d8b10a28122b8" FOREIGN KEY ("topicId") REFERENCES "notification_topic"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_users_templates" ADD CONSTRAINT "FK_738172635323a829f6d0209c308" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_users_templates" ADD CONSTRAINT "FK_078027b3176c9c1a57ef802f905" FOREIGN KEY ("templateId") REFERENCES "notification_template"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_users_templates" ADD CONSTRAINT "FK_7838203c53993dbbd6cb112504c" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_users_templates" ADD CONSTRAINT "FK_245e81fc87bcacc08ca3492e6d0" FOREIGN KEY ("templateId") REFERENCES "coupon_template"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coupon_users_templates" DROP CONSTRAINT "FK_245e81fc87bcacc08ca3492e6d0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_users_templates" DROP CONSTRAINT "FK_7838203c53993dbbd6cb112504c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_users_templates" DROP CONSTRAINT "FK_078027b3176c9c1a57ef802f905"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_users_templates" DROP CONSTRAINT "FK_738172635323a829f6d0209c308"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_users_topics" DROP CONSTRAINT "FK_4d4a2071f96d07d8b10a28122b8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_users_topics" DROP CONSTRAINT "FK_354c3803c84cb387151b89e46cb"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_organization" DROP CONSTRAINT "FK_7143f31467178a6164a42426c15"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_organization" DROP CONSTRAINT "FK_29c3c8cc3ea9db22e4a347f4b5a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users_roles" DROP CONSTRAINT "FK_4fb14631257670efa14b15a3d86"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users_roles" DROP CONSTRAINT "FK_776b7cf9330802e5ef5a8fb18dc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permission" DROP CONSTRAINT "FK_e3a3ba47b7ca00fd23be4ebd6cf"`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permission" DROP CONSTRAINT "FK_3d0a7155eafd75ddba5a7013368"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" DROP CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" DROP CONSTRAINT "FK_288bd73fe2c2318e8d1fa98e199"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon" DROP CONSTRAINT "FK_03de14bf5e5b4410fced2ca9935"`,
    );
    await queryRunner.query(
      `ALTER TABLE "news" DROP CONSTRAINT "FK_18ab67e7662dbc5d45dc53a6e00"`,
    );
    await queryRunner.query(
      `ALTER TABLE "guide" DROP CONSTRAINT "FK_4c7235525a151c930a196341c95"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bicycle" DROP CONSTRAINT "FK_b7e3d4d6d9fd2d801327a6e9af5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lock" DROP CONSTRAINT "FK_7a968870e0d4d80ec4581de10d0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent-trace" DROP CONSTRAINT "FK_ef863f8e79343ebccc4201145c2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent-trace" DROP CONSTRAINT "FK_33e0fb5d27d3e1d142607533dc4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent-trace" DROP CONSTRAINT "FK_a4e6b164b99ca21e921630fa7c6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent-trace" DROP CONSTRAINT "FK_67e1ba12113162fe567bdeb54ac"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" DROP CONSTRAINT "FK_7db6372e83f527412d1535a0220"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" DROP CONSTRAINT "FK_be96dc75422a4f74db7fd6d4825"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" DROP CONSTRAINT "FK_30c9b35027f9da2e63054e262a5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" DROP CONSTRAINT "FK_990e62bd59ba5462c844a2814e8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" DROP CONSTRAINT "FK_56256f53bdf10fd9175619c6068"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" DROP CONSTRAINT "FK_37bf1d42089b8e204dc4973554e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" DROP CONSTRAINT "FK_49296d11229074f058b7274ae2e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tracking" DROP CONSTRAINT "FK_c4aa323f7b896c2bf27eb3a226b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "station" DROP CONSTRAINT "FK_fef34886792ecba7a24e146546c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rating" DROP CONSTRAINT "FK_c8792e474299185887c68c81f7b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rating" DROP CONSTRAINT "FK_a6c53dfc89ba3188b389ef29a62"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP CONSTRAINT "FK_5879d457928036e9c5ec1c4f098"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP CONSTRAINT "FK_58f5c71eaab331645112cf8cfa5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP CONSTRAINT "FK_45c0d39d1f9ceeb56942db93cc5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "report" DROP CONSTRAINT "FK_e347c56b008c2057c9887e230aa"`,
    );
    await queryRunner.query(
      `ALTER TABLE "report" DROP CONSTRAINT "FK_a4d376fbdcecf9baf0e9d0be531"`,
    );
    await queryRunner.query(
      `ALTER TABLE "otp_session" DROP CONSTRAINT "FK_4458365bcfbac5e01bcffb000b3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" DROP CONSTRAINT "FK_b57c9190c5a8b16c4a3f1d5171f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" DROP CONSTRAINT "FK_32a009d9331d7824069b442e152"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" DROP CONSTRAINT "FK_daac59b5f9723aed4b2108d4a5c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" DROP CONSTRAINT "FK_e19c58142ba4a4d1a8db88b70d6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" DROP CONSTRAINT "FK_fb3ff3bd5bd37da242ad9fbc9c9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" DROP CONSTRAINT "FK_275fe11db713fd6f9fd62709917"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_evict" DROP CONSTRAINT "FK_1acb74ba5c65574375f48b43053"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_evict" DROP CONSTRAINT "FK_3fb7e6752f91e93ea88500e0ab4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_evict" DROP CONSTRAINT "FK_bb8d0df814690732af7f338e5a1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment" DROP CONSTRAINT "FK_fb76bf2f52ca15e599f50bb34ae"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_method" DROP CONSTRAINT "FK_903b919e86f752f31dd6cc765d1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "organization" DROP CONSTRAINT "FK_ff8f3f8b5a013de0c4ef49c2793"`,
    );
    await queryRunner.query(
      `ALTER TABLE "district" DROP CONSTRAINT "FK_87dd4370cb62c04bb9613395571"`,
    );
    await queryRunner.query(
      `ALTER TABLE "commune" DROP CONSTRAINT "FK_ec11d963556ea208f895286f375"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_user" DROP CONSTRAINT "FK_f888f48c50e3e879379eff9507b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_user" DROP CONSTRAINT "FK_58e9c549a787b4e525335a2c7dd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_user" DROP CONSTRAINT "FK_2aa37356cdff0afd68bd686a76c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification" DROP CONSTRAINT "FK_1ced25315eb974b73391fb1c81b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" DROP CONSTRAINT "FK_2ebc270eaf05f52f1ea3d32a13f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" DROP CONSTRAINT "FK_ca948073ed4a3ba22030d37b3db"`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" DROP CONSTRAINT "FK_0e1d80763161a33f61850cedcd0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" DROP CONSTRAINT "FK_c1b532127530f9043fb5a797e19"`,
    );
    await queryRunner.query(
      `ALTER TABLE "file" DROP CONSTRAINT "FK_428d8076c938de4c392cf8497b1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "file" DROP CONSTRAINT "FK_6d2ab44c0a95eef23d952db9a79"`,
    );
    await queryRunner.query(
      `ALTER TABLE "report_incident" DROP CONSTRAINT "FK_08c3957063043d9aa384f365a12"`,
    );
    await queryRunner.query(
      `ALTER TABLE "report_incident" DROP CONSTRAINT "FK_3319f663e45006f11e790d88769"`,
    );
    await queryRunner.query(
      `ALTER TABLE "device" DROP CONSTRAINT "FK_9eb58b0b777dbc2864820228ebc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sim" DROP CONSTRAINT "FK_6b62c6c2076a73820676cbbd85a"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_245e81fc87bcacc08ca3492e6d"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7838203c53993dbbd6cb112504"`,
    );
    await queryRunner.query(`DROP TABLE "coupon_users_templates"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_078027b3176c9c1a57ef802f90"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_738172635323a829f6d0209c30"`,
    );
    await queryRunner.query(`DROP TABLE "notification_users_templates"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4d4a2071f96d07d8b10a28122b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_354c3803c84cb387151b89e46c"`,
    );
    await queryRunner.query(`DROP TABLE "notification_users_topics"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7143f31467178a6164a42426c1"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_29c3c8cc3ea9db22e4a347f4b5"`,
    );
    await queryRunner.query(`DROP TABLE "user_organization"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4fb14631257670efa14b15a3d8"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_776b7cf9330802e5ef5a8fb18d"`,
    );
    await queryRunner.query(`DROP TABLE "users_roles"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e3a3ba47b7ca00fd23be4ebd6c"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3d0a7155eafd75ddba5a701336"`,
    );
    await queryRunner.query(`DROP TABLE "role_permission"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f0fd7b3af01f00bc52eae63a40"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_288bd73fe2c2318e8d1fa98e19"`,
    );
    await queryRunner.query(`DROP TABLE "notification_templates_topics"`);
    await queryRunner.query(`DROP TABLE "coupon"`);
    await queryRunner.query(`DROP TABLE "system_config"`);
    await queryRunner.query(`DROP INDEX "public"."idx_log_protocol"`);
    await queryRunner.query(`DROP INDEX "public"."idx_log_IMEI"`);
    await queryRunner.query(`DROP TABLE "log"`);
    await queryRunner.query(`DROP TABLE "notification_count_request"`);
    await queryRunner.query(`DROP TABLE "news"`);
    await queryRunner.query(`DROP TABLE "job_register"`);
    await queryRunner.query(`DROP TABLE "guide"`);
    await queryRunner.query(`DROP TABLE "faq"`);
    await queryRunner.query(`DROP INDEX "public"."idx_bicycle_licensePlate"`);
    await queryRunner.query(`DROP TABLE "bicycle"`);
    await queryRunner.query(`DROP TABLE "lock"`);
    await queryRunner.query(`DROP INDEX "public"."idx_renttrace_IMEI"`);
    await queryRunner.query(`DROP TABLE "rent-trace"`);
    await queryRunner.query(`DROP INDEX "public"."idx_rent_userId"`);
    await queryRunner.query(`DROP TABLE "rent"`);
    await queryRunner.query(`DROP TABLE "tracking"`);
    await queryRunner.query(`DROP TABLE "station"`);
    await queryRunner.query(`DROP TABLE "rating"`);
    await queryRunner.query(`DROP TABLE "user"`);
    await queryRunner.query(`DROP TABLE "report"`);
    await queryRunner.query(`DROP TABLE "otp_session"`);
    await queryRunner.query(`DROP INDEX "public"."idx_bill_userReceiverId"`);
    await queryRunner.query(`DROP INDEX "public"."idx_bill_userShareId"`);
    await queryRunner.query(`DROP INDEX "public"."idx_bill_userId"`);
    await queryRunner.query(`DROP TABLE "bill"`);
    await queryRunner.query(`DROP TABLE "payment_evict"`);
    await queryRunner.query(`DROP TABLE "payment"`);
    await queryRunner.query(`DROP TABLE "payment_method"`);
    await queryRunner.query(`DROP TABLE "organization"`);
    await queryRunner.query(`DROP TABLE "countries"`);
    await queryRunner.query(`DROP TABLE "district"`);
    await queryRunner.query(`DROP TABLE "commune"`);
    await queryRunner.query(`DROP INDEX "public"."idx_ticketUser_userId"`);
    await queryRunner.query(`DROP TABLE "ticket_user"`);
    await queryRunner.query(`DROP TABLE "ticket"`);
    await queryRunner.query(`DROP TABLE "project"`);
    await queryRunner.query(`DROP TABLE "role"`);
    await queryRunner.query(`DROP TABLE "permission"`);
    await queryRunner.query(`DROP TABLE "notification_template"`);
    await queryRunner.query(`DROP TABLE "notification_topic"`);
    await queryRunner.query(`DROP TABLE "notification"`);
    await queryRunner.query(`DROP TABLE "kyc"`);
    await queryRunner.query(`DROP TABLE "file"`);
    await queryRunner.query(`DROP TABLE "report_incident"`);
    await queryRunner.query(`DROP TABLE "device"`);
    await queryRunner.query(`DROP TABLE "coupon_template"`);
    await queryRunner.query(`DROP TABLE "sim"`);
  }
}
