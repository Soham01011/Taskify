import { StyleSheet } from "react-native";
export const styles = StyleSheet.create({
    container: {
        width: '100%',
        marginVertical: 4,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    title: {
        fontSize: 16,
        fontWeight: '700',
        letterSpacing: -0.3,
    },
    groupBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    groupBadgeText: {
        fontSize: 11,
        fontWeight: '600',
    },
    createGroupBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
    },
    createGroupText: {
        fontSize: 12,
        fontWeight: '700',
    },
    uncategorizedCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 12,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 10,
    },
    uncategorizedLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        flex: 1,
    },
    alertIconBox: {
        width: 32,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    uncategorizedTitle: {
        fontSize: 13,
        fontWeight: '700',
    },
    uncategorizedSub: {
        fontSize: 11,
        marginTop: 2,
    },
    reviewBtn: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    reviewBtnText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '700',
    },
    emptyCard: {
        padding: 20,
        borderRadius: 16,
        borderWidth: 1,
        borderStyle: 'dashed',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginVertical: 6,
    },
    emptyIconBox: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyTitle: {
        fontSize: 15,
        fontWeight: '700',
    },
    emptySub: {
        fontSize: 12,
        textAlign: 'center',
        lineHeight: 16,
        maxWidth: 280,
    },
    emptyActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 10,
        marginTop: 4,
    },
    emptyActionText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },
    groupList: {
        gap: 10,
    },
    categoryCard: {
        borderRadius: 14,
        borderWidth: 1,
        overflow: 'hidden',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)', // TODO: adjust for visual match
    },
    summaryHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 14,
    },
    summaryLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1,
    },
    categoryIconBox: {
        width: 38,
        height: 38,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    categoryInfo: {
        flex: 1,
    },
    categoryName: {
        fontSize: 14,
        fontWeight: '700',
    },
    categoryTxCount: {
        fontSize: 11,
        marginTop: 2,
    },
    summaryRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    amountBox: {
        alignItems: 'flex-end',
    },
    categoryAmount: {
        fontSize: 14,
        fontWeight: '700',
    },
    categoryPercent: {
        fontSize: 11,
        marginTop: 2,
    },
    editIconBtn: {
        width: 26,
        height: 26,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
    },
    subGroupContainer: {
        borderTopWidth: 1,
        paddingHorizontal: 12,
        paddingBottom: 12,
        paddingTop: 8,
        gap: 8,
    },
    subGroupBlock: {
        gap: 4,
    },
    subGroupRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 10,
        borderRadius: 10,
    },
    subLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flex: 1,
    },
    subDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    subTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    subName: {
        fontSize: 12,
        fontWeight: '700',
    },
    subTxCountBadge: {
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 4,
    },
    subTxCountText: {
        fontSize: 9,
        fontWeight: '700',
    },
    subMerchants: {
        fontSize: 10,
        marginTop: 2,
    },
    subTapHint: {
        fontSize: 10,
        fontWeight: '600',
        marginTop: 2,
    },
    subRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    subAmount: {
        fontSize: 12,
        fontWeight: '700',
    },
    subPercent: {
        fontSize: 10,
        marginTop: 1,
    },
    subTxList: {
        borderLeftWidth: 2,
        marginLeft: 14,
        paddingLeft: 10,
        gap: 6,
        paddingVertical: 4,
    },
    subTxItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 9,
        borderRadius: 10,
        borderWidth: 1,
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)', // TODO: adjust for visual match
    },
    subTxLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flex: 1,
    },
    subTxTypeIcon: {
        width: 26,
        height: 26,
        borderRadius: 7,
        alignItems: 'center',
        justifyContent: 'center',
    },
    subTxMerchant: {
        fontSize: 12,
        fontWeight: '700',
    },
    subTxMeta: {
        fontSize: 10,
        marginTop: 1,
    },
    subTxRight: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 6,
    },
    subTxAmount: {
        fontSize: 12,
        fontWeight: '700',
    },
    emptySubTxBox: {
        padding: 10,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptySubTxText: {
        fontSize: 11,
        fontStyle: 'italic',
    },
    emptySubNote: {
        fontSize: 11,
        fontStyle: 'italic',
        padding: 6,
    },
});