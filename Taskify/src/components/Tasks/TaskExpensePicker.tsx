import React from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView } from 'react-native';
import { useSelector } from 'react-redux';
import { RootState } from '@/src/store';
import { X } from 'lucide-react-native';

interface TaskExpensePickerProps {
    colors: any;
    selectedCategory: string | null;
    setSelectedCategory: (cat: string | null) => void;
    selectedSubCategory: string | null;
    setSelectedSubCategory: (sub: string | null) => void;
    expenseAmount: string;
    setExpenseAmount: (val: string) => void;
    onClear: () => void;
}

export const TaskExpensePicker: React.FC<TaskExpensePickerProps> = ({
    colors,
    selectedCategory,
    setSelectedCategory,
    selectedSubCategory,
    setSelectedSubCategory,
    expenseAmount,
    setExpenseAmount,
    onClear,
}) => {
    const categories = useSelector((state: RootState) => state.expense.categories);
    const activeGroup = categories.find((c) => c.name === selectedCategory);
    const subCategories = activeGroup?.subCategories || [];

    return (
        <View
            style={{
                backgroundColor: colors.card || colors.background,
                borderRadius: 12,
                padding: 12,
                marginVertical: 8,
                borderWidth: 1,
                borderColor: colors.border,
            }}
        >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                    Link Expense Group (Optional)
                </Text>
                {(selectedCategory || expenseAmount) && (
                    <TouchableOpacity onPress={onClear} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <X size={14} color={colors.textSecondary} />
                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>Clear</Text>
                    </TouchableOpacity>
                )}
            </View>

            {categories.length === 0 ? (
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 8 }}>
                    No expense groups yet. Create groups in the Expenses tab first.
                </Text>
            ) : (
                <>
                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 6 }}>Group</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                            {categories.map((cat) => {
                                const isSelected = cat.name === selectedCategory;
                                return (
                                    <TouchableOpacity
                                        key={cat.id}
                                        onPress={() => {
                                            setSelectedCategory(cat.name);
                                            setSelectedSubCategory(cat.subCategories[0] || 'General');
                                        }}
                                        style={{
                                            paddingHorizontal: 10,
                                            paddingVertical: 6,
                                            borderRadius: 16,
                                            borderWidth: 1,
                                            borderColor: isSelected ? cat.color || colors.primary : colors.border,
                                            backgroundColor: isSelected ? (cat.color || colors.primary) + '20' : 'transparent',
                                        }}
                                    >
                                        <Text
                                            style={{
                                                fontSize: 12,
                                                fontWeight: isSelected ? '600' : '400',
                                                color: isSelected ? cat.color || colors.primary : colors.text,
                                            }}
                                        >
                                            {cat.name}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </ScrollView>

                    {activeGroup && subCategories.length > 0 && (
                        <>
                            <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 6 }}>Sub-group</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                                <View style={{ flexDirection: 'row', gap: 6 }}>
                                    {subCategories.map((sub) => {
                                        const isSelected = sub === selectedSubCategory;
                                        return (
                                            <TouchableOpacity
                                                key={sub}
                                                onPress={() => setSelectedSubCategory(sub)}
                                                style={{
                                                    paddingHorizontal: 10,
                                                    paddingVertical: 5,
                                                    borderRadius: 14,
                                                    borderWidth: 1,
                                                    borderColor: isSelected ? colors.primary : colors.border,
                                                    backgroundColor: isSelected ? colors.primary + '15' : 'transparent',
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        fontSize: 12,
                                                        fontWeight: isSelected ? '600' : '400',
                                                        color: isSelected ? colors.primary : colors.textSecondary,
                                                    }}
                                                >
                                                    {sub}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </ScrollView>
                        </>
                    )}
                </>
            )}

            <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>
                Fixed Amount (Optional)
            </Text>
            <TextInput
                value={expenseAmount}
                onChangeText={(text) => setExpenseAmount(text.replace(/[^0-9.]/g, ''))}
                placeholder="e.g. 500"
                placeholderTextColor={colors.textSecondary}
                keyboardType="decimal-pad"
                style={{
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 8,
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    fontSize: 13,
                    color: colors.text,
                }}
            />
        </View>
    );
};
