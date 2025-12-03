import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 30,
    fontSize: 12,
    backgroundColor: "#f8f8f8",
    fontFamily: "Helvetica"
  },
  title: {
    fontSize: 22,
    marginBottom: 20,
    textAlign: "center",
    color: "#8d053bff",
    fontWeight: "bold"
  },
  userCard: {
    padding: 15,
    marginBottom: 15,
    backgroundColor: "#ffffff",
    borderRadius: 10,
    border: "1px solid #e0e0e0",
    shadowColor: "#00000033",
    shadowOffset: { width: 1, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 5,
    fontWeight: "bold",
    color: "#555555"
  },
  text: {
    fontSize: 12,
    marginBottom: 3,
    color: "#333333"
  },
  negative: {
    color: "#d93025",
    fontWeight: "bold"
  },
  footer: {
    fontSize: 10,
    textAlign: "center",
    marginTop: 20,
    color: "#999999"
  }
});

export const DiaryReportDocument = ({ analyzedEntries }) => {
  const currentDate = new Date().toLocaleDateString();

  return (
    <Document>
      <Page style={styles.page}>
        <Text style={styles.title}>Diary Report</Text>

        {Object.entries(analyzedEntries).map(([email, analysis]) => (
          <View key={email} style={styles.userCard}>
            <Text style={styles.subtitle}>Email: {email}</Text>
            <Text style={styles.text}>Summary: {analysis.summary}</Text>
            <Text style={styles.text}>
            Negative:{" "}
            <Text style={analysis.negative ? { color: "red", fontWeight: "bold" } : { color: "green", fontWeight: "bold" }}>
                {analysis.negative ? "Yes" : "No"}
            </Text>
            </Text>

          </View>
        ))}

        <Text style={styles.footer}>Generated on {currentDate}</Text>
      </Page>
    </Document>
  );
};
