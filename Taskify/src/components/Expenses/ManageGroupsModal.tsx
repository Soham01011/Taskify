import { useAppTheme } from '@/hooks/use-theme';
import { RADIUS, SPACING } from '@/src/constants/theme';
import { CategoryGroup } from '@/src/types/expense';
import { Check, Edit2, Folder, Plus, Trash2, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

interface ManageGroupsModalProps {
  visible: boolean;
  onClose: () => void;
  categories: CategoryGroup[];
  onRenameGroup: (id: string, newName: string) => void;
  onDeleteGroup: (id: string) => void;
  onAddSubCategory: (groupId: string, subCategory: string) => void;
  onRenameSubCategory: (groupId: string, oldName: string, newName: string) => void;
  onDeleteSubCategory: (groupId: string, subCategory: string) => void;
}

export const ManageGroupsModal: React.FC<ManageGroupsModalProps> = ({
  visible,
  onClose,
  categories,
  onRenameGroup,
  onDeleteGroup,
  onAddSubCategory,
  onRenameSubCategory,
  onDeleteSubCategory,
}) => {
  const { colors, isDark } = useAppTheme();

  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupNameInput, setGroupNameInput] = useState('');

  const [editingSub, setEditingSub] = useState<{ groupId: string; oldName: string } | null>(null);
  const [subNameInput, setSubNameInput] = useState('');

  const [newSubInputs, setNewSubInputs] = useState<Record<string, string>>({});

  const handleSaveGroupRename = (id: string) => {
    if (groupNameInput.trim()) {
      onRenameGroup(id, groupNameInput.trim());
    }
    setEditingGroupId(null);
    setGroupNameInput('');
  };

  const handleConfirmDeleteGroup = (grp: CategoryGroup) => {
    Alert.alert(
      'Delete Group',
      `Delete "${grp.name}"? All transactions in this group will be moved to Uncategorized.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDeleteGroup(grp.id),
        },
      ]
    );
  };

  const handleSaveSubRename = (groupId: string, oldName: string) => {
    if (subNameInput.trim()) {
      onRenameSubCategory(groupId, oldName, subNameInput.trim());
    }
    setEditingSub(null);
    setSubNameInput('');
  };

  const handleConfirmDeleteSub = (grp: CategoryGroup, subName: string) => {
    const hasGeneral = grp.subCategories.some(
      (s) => s !== subName && s.toLowerCase() === 'general'
    );
    const targetMsg = hasGeneral
      ? 'Transactions in this sub-group will be moved to General.'
      : 'No General sub-group exists, so transactions will be moved to Uncategorized.';

    Alert.alert('Delete Sub-group', `Delete "${subName}"? ${targetMsg}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => onDeleteSubCategory(grp.id, subName),
      },
    ]);
  };

  const handleAddSub = (groupId: string) => {
    const val = (newSubInputs[groupId] || '').trim();
    if (!val) return;
    onAddSubCategory(groupId, val);
    setNewSubInputs((prev) => ({ ...prev, [groupId]: '' }));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Folder size={18} color={colors.primary} />
              <Text style={[styles.title, { color: colors.text }]}>Manage Groups</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {categories.map((grp) => (
              <View
                key={grp.id}
                style={[
                  styles.groupCard,
                  {
                    backgroundColor: isDark ? '#1A1D21' : '#F8FAFC',
                    borderColor: colors.border,
                  },
                ]}
              >
                {/* Group Header */}
                <View style={styles.groupRow}>
                  {editingGroupId === grp.id ? (
                    <View style={styles.editRow}>
                      <TextInput
                        style={[styles.editInput, { color: colors.text, borderColor: colors.primary }]}
                        value={groupNameInput}
                        onChangeText={setGroupNameInput}
                        autoFocus
                      />
                      <TouchableOpacity onPress={() => handleSaveGroupRename(grp.id)}>
                        <Check size={18} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setEditingGroupId(null)}>
                        <X size={18} color={colors.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <>
                      <Text style={[styles.groupName, { color: colors.text }]} numberOfLines={1}>
                        {grp.name}
                      </Text>
                      <View style={styles.actionsRow}>
                        <TouchableOpacity
                          onPress={() => {
                            setEditingGroupId(grp.id);
                            setGroupNameInput(grp.name);
                          }}
                        >
                          <Edit2 size={16} color={colors.textSecondary} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleConfirmDeleteGroup(grp)}>
                          <Trash2 size={16} color={colors.danger} />
                        </TouchableOpacity>
                      </View>
                    </>
                  )}
                </View>

                {/* Sub-groups */}
                <View style={styles.subList}>
                  {grp.subCategories.map((sub) => {
                    const isEditingThisSub =
                      editingSub?.groupId === grp.id && editingSub?.oldName === sub;
                    return (
                      <View key={sub} style={[styles.subRow, { borderColor: colors.border }]}>
                        {isEditingThisSub ? (
                          <View style={styles.editRow}>
                            <TextInput
                              style={[styles.editInput, { color: colors.text, borderColor: colors.primary }]}
                              value={subNameInput}
                              onChangeText={setSubNameInput}
                              autoFocus
                            />
                            <TouchableOpacity onPress={() => handleSaveSubRename(grp.id, sub)}>
                              <Check size={16} color={colors.primary} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => setEditingSub(null)}>
                              <X size={16} color={colors.textSecondary} />
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <>
                            <Text style={[styles.subName, { color: colors.textSecondary }]} numberOfLines={1}>
                              {sub}
                            </Text>
                            <View style={styles.actionsRow}>
                              <TouchableOpacity
                                onPress={() => {
                                  setEditingSub({ groupId: grp.id, oldName: sub });
                                  setSubNameInput(sub);
                                }}
                              >
                                <Edit2 size={14} color={colors.textSecondary} />
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => handleConfirmDeleteSub(grp, sub)}>
                                <Trash2 size={14} color={colors.danger} />
                              </TouchableOpacity>
                            </View>
                          </>
                        )}
                      </View>
                    );
                  })}

                  {/* Add New Sub-group */}
                  <View style={styles.addSubRow}>
                    <TextInput
                      style={[styles.addSubInput, { color: colors.text, borderColor: colors.border }]}
                      placeholder="New sub-group..."
                      placeholderTextColor={colors.textSecondary}
                      value={newSubInputs[grp.id] || ''}
                      onChangeText={(txt) =>
                        setNewSubInputs((prev) => ({ ...prev, [grp.id]: txt }))
                      }
                    />
                    <TouchableOpacity
                      style={[styles.addSubBtn, { backgroundColor: colors.primary }]}
                      onPress={() => handleAddSub(grp.id)}
                    >
                      <Plus size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderTopWidth: 1,
    padding: SPACING.lg,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  body: {
    maxHeight: 480,
  },
  groupCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: 10,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupName: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  editRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 14,
  },
  subList: {
    gap: 6,
    paddingLeft: 8,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  subName: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  addSubRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  addSubInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
  },
  addSubBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
