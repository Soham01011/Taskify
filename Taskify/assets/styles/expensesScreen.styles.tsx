import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderBottomWidth: 1,
    },
    topBarLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    backButton: {
        padding: 2,
        marginLeft: -4,
    },
    appName: {
        fontSize: 16,
        fontWeight: '800',
        letterSpacing: -0.3,
    },
    appSub: {
        fontSize: 11,
        fontWeight: '500',
    },
    topBarRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    headerActionPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
    },
    headerActionPillText: {
        fontSize: 12,
        fontWeight: '700',
    },
    headerIconButton: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
    },
    globalFilterBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#FF7A0040',
    },
    backToExpensesBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        gap: 2,
    },
    backToExpensesText: {
        color: '#FFFFFF',
        fontSize: 11,
        fontWeight: '700',
    },
    globalFilterLabel: {
        fontSize: 12,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 24,
        gap: 14,
    },
    heroHeaderBlock: {
        gap: 4,
    },
    mainHeading: {
        fontSize: 22,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    privacyRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 6,
    },
    privacyText: {
        fontSize: 12,
        flex: 1,
        lineHeight: 16,
    },
    monthSelectorWrapper: {
        marginHorizontal: -16,
    },
    monthChipsRow: {
        paddingHorizontal: 16,
        gap: 8,
    },
    monthChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
    },
    monthChipText: {
        fontSize: 12,
        fontWeight: '600',
    },
    monthCountBadge: {
        marginLeft: 6,
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 999,
    },
    monthCountText: {
        fontSize: 10,
        fontWeight: '700',
    },
    actionStrip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        overflow: 'hidden',
    },
    primaryActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 12,
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)', // TODO: adjust for visual match
    },
    primaryActionText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '700',
    },
    secondaryActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 12,
        borderWidth: 1,
    },
    secondaryActionText: {
        fontSize: 12,
        fontWeight: '600',
    },
    monthSections: {
        gap: 14,
    },
    fab: {
        position: 'absolute',
        bottom: 24,
        right: 20,
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)', // TODO: adjust for visual match
        zIndex: 99,
    },
});