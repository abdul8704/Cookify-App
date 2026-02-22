import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  ActivityIndicator, Alert, StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import Colors from '../constants/colors';
import { getAllUsers, updateUserRole, deleteUser } from '../services/api';

export default function AdminUsersScreen() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [togglingRole, setTogglingRole] = useState(null);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getAllUsers();
      if (res.success) setUsers(res.data || []);
    } catch (err) {
      console.error('Fetch users error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const filtered = users.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q)
    );
  });

  const handleToggleRole = (user) => {
    const newRole = user.role === 'admin' ? 'user' : 'admin';
    const action = newRole === 'admin' ? 'promote to admin' : 'demote to user';

    Alert.alert(
      'Change Role',
      `Are you sure you want to ${action} "${user.name || user.username}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setTogglingRole(user._id);
            try {
              const res = await updateUserRole(user._id, newRole);
              if (res.success) {
                fetchUsers();
              } else {
                Alert.alert('Error', res.message || 'Role update failed');
              }
            } catch (err) {
              Alert.alert('Error', err.response?.data?.message || 'Role update failed');
            } finally {
              setTogglingRole(null);
            }
          },
        },
      ]
    );
  };

  const handleDeleteUser = (user) => {
    Alert.alert(
      'Delete User',
      `Are you sure you want to delete "${user.name || user.username}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await deleteUser(user._id);
              if (res.success) {
                fetchUsers();
              } else {
                Alert.alert('Error', res.message || 'Delete failed');
              }
            } catch (err) {
              Alert.alert('Error', err.response?.data?.message || 'Delete failed');
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }) => {
    const isAdmin = item.role === 'admin';

    return (
      <View style={s.userCard}>
        <View style={s.avatarCircle}>
          <Text style={s.avatarText}>
            {(item.name || item.username || '?').charAt(0).toUpperCase()}
          </Text>
        </View>

        <View style={s.userInfo}>
          <View style={s.nameRow}>
            <Text style={s.userName} numberOfLines={1}>{item.name || 'Unnamed'}</Text>
            <View style={[s.roleBadge, isAdmin ? s.roleBadgeAdmin : s.roleBadgeUser]}>
              <Text style={[s.roleBadgeText, isAdmin ? s.roleBadgeTextAdmin : s.roleBadgeTextUser]}>
                {isAdmin ? 'Admin' : 'User'}
              </Text>
            </View>
          </View>
          <Text style={s.userUsername}>@{item.username}</Text>
          <Text style={s.userEmail}>{item.email}</Text>
        </View>

        <View style={s.userActions}>
          <TouchableOpacity
            style={[s.roleToggleBtn, isAdmin ? s.roleToggleBtnDemote : s.roleToggleBtnPromote]}
            onPress={() => handleToggleRole(item)}
            disabled={togglingRole === item._id}
          >
            {togglingRole === item._id ? (
              <ActivityIndicator size="small" color={isAdmin ? Colors.warning : Colors.primary} />
            ) : (
              <Feather
                name={isAdmin ? 'arrow-down' : 'arrow-up'}
                size={16}
                color={isAdmin ? Colors.warning : Colors.primary}
              />
            )}
          </TouchableOpacity>
          <TouchableOpacity style={s.deleteBtn} onPress={() => handleDeleteUser(item)}>
            <Feather name="trash-2" size={16} color={Colors.error} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const adminCount = users.filter((u) => u.role === 'admin').length;
  const userCount = users.filter((u) => u.role === 'user').length;

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Users</Text>
        <Text style={s.headerSubtitle}>
          {adminCount} admin{adminCount !== 1 ? 's' : ''} · {userCount} user{userCount !== 1 ? 's' : ''}
        </Text>
      </View>

      <View style={s.searchRow}>
        <Feather name="search" size={18} color={Colors.textMuted} style={{ marginRight: 10 }} />
        <TextInput
          style={s.searchInput}
          placeholder="Search users..."
          placeholderTextColor={Colors.placeholder}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Feather name="x" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={s.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={s.centered}>
          <Feather name="users" size={48} color={Colors.disabled} />
          <Text style={s.emptyText}>
            {searchQuery ? 'No matching users' : 'No users found'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          renderItem={renderItem}
          keyExtractor={(item) => item._id}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 4 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 24, marginVertical: 10,
    height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.inputBackground, paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15, color: Colors.textPrimary },
  listContent: { paddingHorizontal: 24, paddingBottom: 100 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 15, color: Colors.textSecondary, marginTop: 12 },
  userCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    borderRadius: 14, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: Colors.border,
  },
  avatarCircle: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: Colors.surfaceAlt,
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  avatarText: { fontSize: 18, fontWeight: '700', color: Colors.primary },
  userInfo: { flex: 1, marginRight: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  userName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, flexShrink: 1 },
  userUsername: { fontSize: 13, color: Colors.textSecondary, marginTop: 1 },
  userEmail: { fontSize: 12, color: Colors.textMuted, marginTop: 1 },
  roleBadge: {
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6,
  },
  roleBadgeAdmin: { backgroundColor: '#FEF3C7' },
  roleBadgeUser: { backgroundColor: Colors.surfaceAlt },
  roleBadgeText: { fontSize: 11, fontWeight: '700' },
  roleBadgeTextAdmin: { color: '#D97706' },
  roleBadgeTextUser: { color: Colors.textSecondary },
  userActions: { flexDirection: 'column', gap: 6 },
  roleToggleBtn: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  roleToggleBtnPromote: { backgroundColor: Colors.surfaceAlt },
  roleToggleBtnDemote: { backgroundColor: '#FEF3C7' },
  deleteBtn: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: '#FEF2F2',
    alignItems: 'center', justifyContent: 'center',
  },
});
