import React, { useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    FlatList,
} from 'react-native';
import { useAppTheme } from '@/hooks/use-theme';
import { GenieAnimation } from '@/src/components/GenieAnimation';
import { workflowsApi, WorkflowNode } from '@/src/api/workflows';
import { styles } from '@/assets/styles/create-edge-modal.styles'

export const CreateEdgeModal = ({
    workflowId,
    nodes,
    onSuccess,
    onCancel
}: {
    workflowId: string;
    nodes: WorkflowNode[];
    onSuccess: () => void;
    onCancel: () => void;
}) => {
    const { colors } = useAppTheme();
    const [fromNodeId, setFromNodeId] = useState<string | null>(null);
    const [toNodeId, setToNodeId] = useState<string | null>(null);
    const [edgeType, setEdgeType] = useState<'BLOCKS' | 'RELATED' | 'SOFT_BLOCK'>('BLOCKS');
    const [loading, setLoading] = useState(false);

    const handleCreate = async () => {
        if (!fromNodeId || !toNodeId || fromNodeId === toNodeId) return;
        setLoading(true);
        try {
            await workflowsApi.createEdge(workflowId, {
                from_node_id: fromNodeId,
                to_node_id: toNodeId,
                edge_type: edgeType,
            });
            onSuccess();
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <GenieAnimation>
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.title, { color: colors.text }]}>Connect Nodes</Text>

                <View style={styles.section}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>From Node</Text>
                    <FlatList
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.nodeList}
                        data={nodes}
                        keyExtractor={(node) => node._id}
                        renderItem={({ item: node }) => (
                            <TouchableOpacity
                                style={[
                                    styles.nodeBtn,
                                    { borderColor: colors.border },
                                    fromNodeId === node._id && { backgroundColor: colors.primary + '20', borderColor: colors.primary }
                                ]}
                                onPress={() => setFromNodeId(node._id)}
                            >
                                <Text style={[{ color: colors.text }, fromNodeId === node._id && { color: colors.primary }]}>
                                    {node.source_data?.title || 'Unknown Node'}
                                </Text>
                            </TouchableOpacity>
                        )}
                    />
                </View>

                <View style={styles.section}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>To Node</Text>
                    <FlatList
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.nodeList}
                        data={nodes}
                        keyExtractor={(node) => node._id}
                        renderItem={({ item: node }) => (
                            <TouchableOpacity
                                style={[
                                    styles.nodeBtn,
                                    { borderColor: colors.border },
                                    toNodeId === node._id && { backgroundColor: colors.primary + '20', borderColor: colors.primary }
                                ]}
                                onPress={() => setToNodeId(node._id)}
                            >
                                <Text style={[{ color: colors.text }, toNodeId === node._id && { color: colors.primary }]}>
                                    {node.source_data?.title || 'Unknown Node'}
                                </Text>
                            </TouchableOpacity>
                        )}
                    />
                </View>

                <View style={styles.section}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Edge Type</Text>
                    <View style={styles.typeSelector}>
                        {(['BLOCKS', 'RELATED', 'SOFT_BLOCK'] as const).map(type => (
                            <TouchableOpacity
                                key={type}
                                style={[
                                    styles.typeBtn,
                                    { borderColor: colors.border },
                                    edgeType === type && { backgroundColor: colors.primary + '20', borderColor: colors.primary }
                                ]}
                                onPress={() => setEdgeType(type)}
                            >
                                <Text style={[{ color: colors.text, fontSize: 12 }, edgeType === type && { color: colors.primary, fontWeight: '700' }]}>
                                    {type}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <View style={styles.actions}>
                    <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
                        <Text style={{ color: colors.textSecondary }}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[
                            styles.addBtn,
                            { backgroundColor: colors.primary },
                            (!fromNodeId || !toNodeId || fromNodeId === toNodeId || loading) && { opacity: 0.5 }
                        ]}
                        onPress={handleCreate}
                        disabled={!fromNodeId || !toNodeId || fromNodeId === toNodeId || loading}
                    >
                        {loading ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: 'bold' }}>Connect</Text>}
                    </TouchableOpacity>
                </View>
            </View>
        </GenieAnimation>
    );
};


