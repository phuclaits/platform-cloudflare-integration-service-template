import type { FunctionDef } from "../types";
import { helloworld } from "./helloworld";
import { sampleEvent } from "./sampleEvent";
import { sampleCron } from "./sampleCron";

/**
 * Đăng ký function. Thêm function mới: tạo thư mục trong src/functions/ rồi thêm vào mảng này.
 */
export const functions: FunctionDef[] = [helloworld, sampleEvent, sampleCron];
