/** public-api 응답 타입(레퍼런스 화면이 쓰는 필드만). */

/** GET /user/profile — UserProfileModel */
export type UserProfile = {
	id: number;
	loginId: string;
	email: string | null;
	emailVerified: boolean;
	phone: string | null;
	name: string | null;
	nickname: string | null;
	profileImage: string | null;
	createdAt: string;
};

/** PUT /user/profile — 세 필드를 항상 보낸다. null 은 "바꾸지 않음" 이라 비운 값은 빈 문자열로 보낸다. */
export type ProfileUpdate = { name: string; nickname: string; phone: string };

/** GET /user/sessions — UserSessionModel */
export type UserSession = {
	id: number;
	sessionId: string;
	deviceType: string | null;
	deviceInfo: string | null;
	ipAddress: string | null;
	lastActivityAt: string;
	createdAt: string;
	isCurrentSession: boolean;
};

export type ProductInfo = {
	id: number;
	status: string;
	name: string;
	description: string | null;
	price: number;
	categoryId: number | null;
};
