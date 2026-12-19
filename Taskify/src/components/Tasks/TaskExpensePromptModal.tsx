import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity } from 'react-native';

interface TaskExpensePromptModalProps {
    visible: boolean;
    colors: any;
    taskTitle: string;
    category: string;
    subCategory: string;
    onConfirm: (amount: number) => void;
    onCancel: () => void;
}

export const TaskExpensePromptModal: React.FC<TaskExpensePromptModalProps> = ({
    visible,
    colors,
    taskTitle,
    category,
    subCategory,
    onConfirm,
    onCancel,
}) => {
    const [amountText, setAmountText] = useState('');

    useEffect(() => {
        if (visible) {
            setAmountText('');
        }
    }, [visible]);

    const handleSave = () => {
        const parsed = parseFloat(amountText);
        onConfirm(!isNaN(parsed) && parsed >= 0 ? parsed : 0);
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onCancel}
        >
            <View
                style={{
                    flex: 1,
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: 20,
                }}
            >
                <View
                    style={{
                        width: '100%',
                        maxWidth: 360,
                        backgroundColor: colors.card || colors.background,
                        borderRadius: 16,
                        padding: 20,
                        borderWidth: 1,
                        borderColor: colors.border,
                    }}
                >
                    <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 4 }}>
                        Enter Amount Spent
                    </Text>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 12 }}>
                        {taskTitle} • {category} ({subCategory})
                    </Text>

                    <TextInput
                        value={amountText}
                        onChangeText={(text) => setAmountText(text.replace(/[^0-9.]/g, ''))}
                        placeholder="0.00"
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="decimal-pad"
                        autoFocus
                        style={{
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: 10,
                            paddingHorizontal: 12,
                            paddingVertical: 10,
                            fontSize: 16,
                            color: colors.text,
                            marginBottom: 16,
                        }}
                    />

                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                        <TouchableOpacity
                            onPress={onCancel}
                            style={{
                                paddingHorizontal: 14,
                                paddingVertical: 8,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: colors.border,
                            }}
                        >
                            <Text style={{ fontSize: 14, color: colors.textSecondary }}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={handleSave}
                            style={{
                                paddingHorizontal: 16,
                                paddingVertical: 8,
                                borderRadius: 8,
                                backgroundColor: colors.primary,
                            }}
                        >
                            <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>
                                Complete & Save
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};
