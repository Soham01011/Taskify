import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { RootState, AppDispatch } from '@/src/store';
import { deleteTaskExpenseRecord } from '@/src/store/slices/expenseSlice';
import { MonthSummary } from '@/src/types/expense';
import { CheckCircle2, Trash2 } from 'lucide-react-native';

interface TaskExpenseComparisonCardProps {
    colors: any;
    activeMonthKey: string;
    monthSummary: MonthSummary | null;
}

export const TaskExpenseComparisonCard: React.FC<TaskExpenseComparisonCardProps> = ({
    colors,
    activeMonthKey,
    monthSummary,
}) => {
    const dispatch = useDispatch<AppDispatch>();
    const taskExpenseRecords = useSelector(
        (state: RootState) => state.expense.taskExpenseRecords || []
    );

    const monthRecords = useMemo(() => {
        if (!activeMonthKey || activeMonthKey === 'all') return taskExpenseRecords;
        return taskExpenseRecords.filter((r) => r.monthKey === activeMonthKey);
    }, [taskExpenseRecords, activeMonthKey]);

    const groupedComparison = useMemo(() => {
        const map = new Map<
            string,
            { category: string; subCategory: string; taskSpent: number; count: number }
        >();
        monthRecords.forEach((rec) => {
            const key = `${rec.category}::${rec.subCategory}`;
            const existing = map.get(key) || {
                category: rec.category,
                subCategory: rec.subCategory,
                taskSpent: 0,
                count: 0,
            };
            existing.taskSpent += rec.amount || 0;
            existing.count += 1;
            map.set(key, existing);
        });

        return Array.from(map.values()).map((item) => {
            const catBreakdown = monthSummary?.categoryBreakdown.find(
                (c) => c.category.name === item.category
            );
            const subBreakdown = catBreakdown?.subGroups.find(
                (s) => s.name === item.subCategory
            );
            const actualSpent = subBreakdown ? subBreakdown.amount : 0;
            const diff = actualSpent - item.taskSpent;
            return { ...item, actualSpent, diff };
        });
    }, [monthRecords, monthSummary]);

    if (monthRecords.length === 0) {
        return null;
    }

    const totalTaskSpent = monthRecords.reduce((sum, r) => sum + (r.amount || 0), 0);

    return (
        <View
            style={{
                backgroundColor: colors.card,
                borderRadius: 16,
                padding: 16,
                marginHorizontal: 16,
                marginBottom: 16,
                borderWidth: 1,
                borderColor: colors.border,
            }}
        >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={18} color={colors.primary} />
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                        Task-Tracked Spend
                    </Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>
                    ₹{totalTaskSpent.toLocaleString('en-IN')}
                </Text>
            </View>

            {groupedComparison.map((item) => (
                <View
                    key={`${item.category}-${item.subCategory}`}
                    style={{
                        paddingVertical: 8,
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                    }}
                >
                    <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                            {item.category} • {item.subCategory}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                            {item.count} completed {item.count === 1 ? 'task' : 'tasks'}
                        </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                            Tasks: ₹{item.taskSpent.toLocaleString('en-IN')}
                        </Text>
                        <Text
                            style={{
                                fontSize: 11,
                                color: item.diff === 0 ? '#10B981' : colors.textSecondary,
                            }}
                        >
                            Statement: ₹{item.actualSpent.toLocaleString('en-IN')}
                        </Text>
                    </View>
                </View>
            ))}

            <View style={{ marginTop: 10 }}>
                {monthRecords.slice(0, 5).map((rec) => (
                    <View
                        key={rec.id}
                        style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            paddingVertical: 4,
                        }}
                    >
                        <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1 }} numberOfLines={1}>
                            {rec.taskTitle} ({rec.date})
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Text style={{ fontSize: 12, fontWeight: '500', color: colors.text }}>
                                ₹{(rec.amount || 0).toLocaleString('en-IN')}
                            </Text>
                            <TouchableOpacity onPress={() => dispatch(deleteTaskExpenseRecord(rec.id))}>
                                <Trash2 size={13} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </View>
                    </View>
                ))}
            </View>
        </View>
    );
};
