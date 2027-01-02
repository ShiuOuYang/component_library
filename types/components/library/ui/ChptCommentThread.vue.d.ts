import { type MentionTrigger } from './ChptMentionInput.vue';
import { type Mention } from '../shared/mention';
import { type CommentAuthor, type CommentItem } from '../shared/commentThread';
export interface ChptCommentThreadProps {
    /** 留言（v-model） */
    modelValue?: CommentItem[];
    /** 目前登入的人；沒給時只能看（不能留言） */
    currentUser?: CommentAuthor | null;
    /** @ / # 提及的來源（同 ChptMentionInput） */
    triggers?: MentionTrigger[];
    /** 可以編輯 / 刪除別人的留言 */
    moderator?: boolean;
    /** 最上層的排序 */
    order?: 'oldest' | 'newest';
    /** 字數上限 */
    maxLength?: number | null;
    title?: string;
    placeholder?: string;
    emptyText?: string;
    /** 「現在」（相對時間）；不給時用現在並每分鐘更新 */
    now?: number | Date | null;
    /** 新留言的 id；不給時自動產生 */
    idFactory?: (() => string) | null;
    readonly?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptCommentThreadProps, {
    /** 留言總數（含回覆） */
    count: import("vue").ComputedRef<number>;
    /** 開始回覆某一則 */
    reply: (id: string) => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (items: CommentItem[]) => any;
    remove: (payload: {
        comment: CommentItem;
        parentId: string | null;
    }) => any;
    edit: (payload: {
        comment: CommentItem;
        before: CommentItem;
        addedMentions: Mention[];
    }) => any;
    create: (payload: {
        comment: CommentItem;
        parentId: string | null;
        mentions: Mention[];
    }) => any;
    resolve: (payload: {
        comment: CommentItem;
        resolved: boolean;
    }) => any;
}, string, import("vue").PublicProps, Readonly<ChptCommentThreadProps> & Readonly<{
    "onUpdate:modelValue"?: ((items: CommentItem[]) => any) | undefined;
    onRemove?: ((payload: {
        comment: CommentItem;
        parentId: string | null;
    }) => any) | undefined;
    onEdit?: ((payload: {
        comment: CommentItem;
        before: CommentItem;
        addedMentions: Mention[];
    }) => any) | undefined;
    onCreate?: ((payload: {
        comment: CommentItem;
        parentId: string | null;
        mentions: Mention[];
    }) => any) | undefined;
    onResolve?: ((payload: {
        comment: CommentItem;
        resolved: boolean;
    }) => any) | undefined;
}>, {
    title: string;
    now: number | Date | null;
    order: "oldest" | "newest";
    modelValue: CommentItem[];
    placeholder: string;
    readonly: boolean;
    emptyText: string;
    triggers: MentionTrigger[];
    maxLength: number | null;
    currentUser: CommentAuthor | null;
    moderator: boolean;
    idFactory: (() => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
