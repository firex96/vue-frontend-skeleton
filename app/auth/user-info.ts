/** GET /users/me 응답(public-api AuthUserInfoModel). groups 는 역할 코드(USER·ADMIN·SUPER_ADMIN)다. */
export type UserInfo = {
	id: number;
	loginId: string;
	email: string | null;
	name: string | null;
	nickname: string | null;
	phone: string | null;
	profileImage: string | null;
	groups: string[];
};
